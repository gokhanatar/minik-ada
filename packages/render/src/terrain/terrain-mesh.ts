import { PAINT_BASE_PRIORITY, paintBase, paintOver, RAMP_E, RAMP_N, RAMP_S, TERRAIN_STEP_U, WATER_FLOOR_U, WATER_SURFACE_U, type TerrainRead } from "@minik/core";
import { paletteUv, toneColor, type ToneId, type ToneValue } from "@minik/geo";
import { CELL_U, PARCEL_CELLS } from "@minik/schema";

/**
 * Terrain mesh generation (docs/17 §3.2–3.4): pure, knows nothing of Babylon (testable, can move to a
 * worker). Each cell's top surface carries heights on a 4x4 lattice (edge strip 4 U); lattice points
 * touching a lower neighbor or the sea drop by the bevel. On the shared edge of two cells, the gap
 * between the two surface lines is closed with a vertical wall, so every level/ramp/water combination
 * yields a hole-free surface. The cliff face is drawn by the edge's owner (N/W edge); no double draws.
 * Units: meters (1 cell = 1 m).
 */

export type V3 = [number, number, number];
export type UV = readonly [number, number];

export const STEP_M = TERRAIN_STEP_U / CELL_U; // 0.5 m
export const WATER_Y = WATER_SURFACE_U / CELL_U;
const STEP = STEP_M;
const FLOOR_Y = WATER_FLOOR_U / CELL_U;
/** Floor of the locked area and the sea strip. */
export const SEA_BOTTOM = -1.2;
/** Edge strip: paint bleed and cliff bevel width (4 U, docs/17 §8). */
const BORDER = 4 / CELL_U;
const CHAMFER = 0.12;
const OFF = [0, BORDER, 1 - BORDER, 1] as const;
const S = PARCEL_CELLS;

const tone = (t: ToneId, v: ToneValue): UV => paletteUv(toneColor(t, v));
const deeper = (v: ToneValue): ToneValue => (v < 4 ? ((v + 1) as ToneValue) : 4);

/** Base paints (PAINT_BASE_IDS order): grass, dry grass, sand, soil, rock, gravel, moss, snow. */
const BASE_TONES: ReadonlyArray<readonly [ToneId, ToneValue]> = [
  ["grass", 2],
  ["sprout", 2],
  ["honey", 1],
  ["clay", 3],
  ["pebble", 3],
  ["pebble", 2],
  ["grass", 3],
  ["sky", 1],
];
/** Overlay paints (PAINT_OVER_IDS order): none, path, flower cover, leaf cover, stone scatter. */
const OVER_TONES: ReadonlyArray<readonly [ToneId, ToneValue] | null> = [null, ["clay", 2], ["lilac", 2], ["apricot", 3], ["pebble", 1]];

const BASE_UV = BASE_TONES.map(([t, v]) => tone(t, v));
const FLOOR_UV = BASE_TONES.map(([t, v]) => tone(t, deeper(v)));
const OVER_UV = OVER_TONES.map((x) => (x ? tone(x[0], x[1]) : null));
const CLIFF_UV = tone("clay", 2);
const CLIFF_SIDE_UV = tone("clay", 3);
export const WATER_UV = tone("lagoon", 2);
export const SEA_FLOOR_UV = tone("lagoon", 4);

export interface Buf {
  pos: number[];
  nrm: number[];
  uv: number[];
}

/** Babylon (left-handed) front face: cross(e1, e2) . n < 0. Direction is forced via `want`; the normal comes from the geometry. */
function tri(b: Buf, p0: V3, p1: V3, p2: V3, want: V3, uv: UV): void {
  const e1x = p1[0] - p0[0];
  const e1y = p1[1] - p0[1];
  const e1z = p1[2] - p0[2];
  const e2x = p2[0] - p0[0];
  const e2y = p2[1] - p0[1];
  const e2z = p2[2] - p0[2];
  let cx = e1y * e2z - e1z * e2y;
  let cy = e1z * e2x - e1x * e2z;
  let cz = e1x * e2y - e1y * e2x;
  const len = Math.hypot(cx, cy, cz);
  if (len < 1e-7) return;
  let a = p1;
  let c = p2;
  if (cx * want[0] + cy * want[1] + cz * want[2] > 0) {
    a = p2;
    c = p1;
    cx = -cx;
    cy = -cy;
    cz = -cz;
  }
  const nx = -cx / len;
  const ny = -cy / len;
  const nz = -cz / len;
  for (const p of [p0, a, c]) {
    b.pos.push(p[0], p[1], p[2]);
    b.nrm.push(nx, ny, nz);
    b.uv.push(uv[0], uv[1]);
  }
}

export function quad(b: Buf, p0: V3, p1: V3, p2: V3, p3: V3, want: V3, uv: UV): void {
  tri(b, p0, p1, p2, want, uv);
  tri(b, p0, p2, p3, want, uv);
}

interface CellInfo {
  open: boolean;
  h: number;
  ramp: number;
  base: number;
  over: number;
}

const SEA_CELL: CellInfo = { open: false, h: -1, ramp: 0, base: 2, over: 0 };
const MARGIN = 2;
const GRID = S + 2 * MARGIN;

/**
 * Cache of cell info and lattice heights for the chunk + a 2-cell margin: the terrain reader is hit once
 * per cell during a build (docs/17 §6: chunk <= 12 ms).
 */
class Sampler {
  private readonly x0: number;
  private readonly z0: number;
  private readonly cells: CellInfo[] = [];
  private readonly lattice = new Map<number, Float64Array>();

  constructor(
    private readonly t: TerrainRead,
    px: number,
    pz: number,
  ) {
    this.x0 = px * S - MARGIN;
    this.z0 = pz * S - MARGIN;
    for (let gz = 0; gz < GRID; gz++) for (let gx = 0; gx < GRID; gx++) this.cells.push(this.read(this.x0 + gx, this.z0 + gz));
  }

  private read(cx: number, cz: number): CellInfo {
    const t = this.t;
    if (!t.open(cx, cz)) return SEA_CELL;
    const p = t.paint(cx, cz);
    const base = paintBase(p);
    const over = paintOver(p);
    return { open: true, h: t.level(cx, cz), ramp: t.ramp(cx, cz), base: base < BASE_UV.length ? base : 0, over: over < OVER_UV.length ? over : 0 };
  }

  cell(cx: number, cz: number): CellInfo {
    const gx = cx - this.x0;
    const gz = cz - this.z0;
    if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID) return this.read(cx, cz);
    return this.cells[gz * GRID + gx]!;
  }

  /** Surface height of lattice point (i, j in 0..3). */
  surf(cx: number, cz: number, i: number, j: number): number {
    const key = (cx - this.x0 + 64) * 4096 + (cz - this.z0 + 64);
    let l = this.lattice.get(key);
    if (!l) {
      l = new Float64Array(16);
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) l[a * 4 + b] = this.compute(cx, cz, a, b);
      this.lattice.set(key, l);
    }
    return l[i * 4 + j]!;
  }

  private compute(cx: number, cz: number, i: number, j: number): number {
    const me = this.cell(cx, cz);
    if (!me.open) return SEA_BOTTOM;
    const h = me.h;
    if (h < 0) return FLOOR_Y;
    const r = me.ramp;
    if (r) {
      const fx = OFF[i]!;
      const fz = OFF[j]!;
      const along = r === RAMP_N ? 1 - fz : r === RAMP_S ? fz : r === RAMP_E ? fx : 1 - fx;
      return (h + along) * STEP;
    }
    return h * STEP - (this.dropped(cx, cz, h, i, j) ? CHAMFER : 0);
  }

  /** If any neighbor touching the point is lower land/water or the sea, the bevel drops (a ramp does not count as lower). */
  private dropped(cx: number, cz: number, h: number, i: number, j: number): boolean {
    const x1 = i === 0 ? -1 : i === 3 ? 1 : 0;
    const z1 = j === 0 ? -1 : j === 3 ? 1 : 0;
    for (const dx of x1 ? [x1, 0] : [0]) {
      for (const dz of z1 ? [z1, 0] : [0]) {
        if (!dx && !dz) continue;
        const n = this.cell(cx + dx, cz + dz);
        if (!n.open || (!n.ramp && n.h < h)) return true;
      }
    }
    return false;
  }
}

/** Paint zone color: 3x3 zones (center, edge strips, corners); bleed and path joining. */
function regionUv(sm: Sampler, cx: number, cz: number, me: CellInfo, ri: number, rj: number): UV {
  if (me.h < 0) return FLOOR_UV[me.base]!;
  const dx = ri === 0 ? -1 : ri === 2 ? 1 : 0;
  const dz = rj === 0 ? -1 : rj === 2 ? 1 : 0;
  if (!dx && !dz) return me.over ? OVER_UV[me.over]! : BASE_UV[me.base]!;
  const offs: Array<[number, number]> = dx && dz ? [[dx, 0], [0, dz], [dx, dz]] : [[dx, dz]];
  const ns = offs.map(([ox, oz]) => sm.cell(cx + ox, cz + oz));
  // A different height or a ramp cuts the paint (docs/17 §3.4).
  const same = (n: CellInfo) => n.open && !n.ramp && !me.ramp && n.h === me.h;
  if (me.over && ns.every((n) => same(n) && n.over === me.over)) return OVER_UV[me.over]!;
  let best = me.base;
  for (const n of ns) if (same(n) && PAINT_BASE_PRIORITY[n.base]! > PAINT_BASE_PRIORITY[best]!) best = n.base;
  return BASE_UV[best]!;
}

/**
 * Shared edge seam: closes the gap between two surface lines along the edge (a: this cell, b: neighbor).
 * `toB` is the direction the face points when a is higher. If the lines cross, the segment is split at
 * the intersection.
 */
function seam(buf: Buf, pts: Array<[number, number]>, a: number[], b: number[], toB: V3): void {
  const toA: V3 = [-toB[0], -toB[1], -toB[2]];
  for (let k = 0; k < 3; k++) {
    const [x0, z0] = pts[k]!;
    const [x1, z1] = pts[k + 1]!;
    const a0 = a[k]!;
    const a1 = a[k + 1]!;
    const b0 = b[k]!;
    const b1 = b[k + 1]!;
    const d0 = a0 - b0;
    const d1 = a1 - b1;
    if (Math.abs(d0) < 1e-6 && Math.abs(d1) < 1e-6) continue;
    const uv = toB[0] !== 0 ? CLIFF_SIDE_UV : CLIFF_UV;
    if (d0 >= -1e-6 && d1 >= -1e-6) {
      quad(buf, [x0, b0, z0], [x1, b1, z1], [x1, a1, z1], [x0, a0, z0], toB, uv);
    } else if (d0 <= 1e-6 && d1 <= 1e-6) {
      quad(buf, [x0, a0, z0], [x1, a1, z1], [x1, b1, z1], [x0, b0, z0], toA, uv);
    } else {
      const s = d0 / (d0 - d1);
      const xc = x0 + (x1 - x0) * s;
      const zc = z0 + (z1 - z0) * s;
      const yc = a0 + (a1 - a0) * s;
      tri(buf, [x0, a0, z0], [x0, b0, z0], [xc, yc, zc], d0 > 0 ? toB : toA, uv);
      tri(buf, [x1, a1, z1], [x1, b1, z1], [xc, yc, zc], d1 > 0 ? toB : toA, uv);
    }
  }
}

/** Mesh data of a single chunk (pure; testable and movable to a worker). */
export function buildChunkGeometry(t: TerrainRead, px: number, pz: number): Buf {
  const sm = new Sampler(t, px, pz);
  const buf: Buf = { pos: [], nrm: [], uv: [] };
  const up: V3 = [0, 1, 0];
  for (let lz = 0; lz < S; lz++) {
    for (let lx = 0; lx < S; lx++) {
      const cx = px * S + lx;
      const cz = pz * S + lz;
      const me = sm.cell(cx, cz);
      if (!me.open) continue;
      // Top surface lattice and zone colors.
      const hgt: number[][] = [];
      let flat = true;
      for (let i = 0; i < 4; i++) {
        hgt.push([]);
        for (let j = 0; j < 4; j++) hgt[i]!.push(sm.surf(cx, cz, i, j));
      }
      const uvs: UV[][] = [];
      for (let ri = 0; ri < 3; ri++) {
        uvs.push([]);
        for (let rj = 0; rj < 3; rj++) {
          const u = regionUv(sm, cx, cz, me, ri, rj);
          uvs[ri]!.push(u);
          if (u !== uvs[0]![0]) flat = false;
        }
      }
      if (!me.ramp) {
        const h0 = hgt[0]![0]!;
        for (let i = 0; i < 4 && flat; i++) for (let j = 0; j < 4; j++) if (hgt[i]![j] !== h0) flat = false;
      }
      if (flat) {
        quad(buf, [cx, hgt[0]![0]!, cz], [cx + 1, hgt[3]![0]!, cz], [cx + 1, hgt[3]![3]!, cz + 1], [cx, hgt[0]![3]!, cz + 1], up, uvs[0]![0]!);
      } else {
        for (let ri = 0; ri < 3; ri++) {
          for (let rj = 0; rj < 3; rj++) {
            const x0 = cx + OFF[ri]!;
            const x1 = cx + OFF[ri + 1]!;
            const z0 = cz + OFF[rj]!;
            const z1 = cz + OFF[rj + 1]!;
            quad(buf, [x0, hgt[ri]![rj]!, z0], [x1, hgt[ri + 1]![rj]!, z0], [x1, hgt[ri + 1]![rj + 1]!, z1], [x0, hgt[ri]![rj + 1]!, z1], up, uvs[ri]![rj]!);
          }
        }
      }
      // Edge seams: the N and W edges always belong to this cell; E and S only if the neighbor is not unlocked.
      const north = [0, 1, 2, 3].map((i) => hgt[i]![0]!);
      const nN = [0, 1, 2, 3].map((i) => sm.surf(cx, cz - 1, i, 3));
      seam(buf, OFF.map((o) => [cx + o, cz] as [number, number]), north, nN, [0, 0, -1]);
      const west = [0, 1, 2, 3].map((j) => hgt[0]![j]!);
      const nW = [0, 1, 2, 3].map((j) => sm.surf(cx - 1, cz, 3, j));
      seam(buf, OFF.map((o) => [cx, cz + o] as [number, number]), west, nW, [-1, 0, 0]);
      if (!sm.cell(cx + 1, cz).open) {
        const east = [0, 1, 2, 3].map((j) => hgt[3]![j]!);
        seam(buf, OFF.map((o) => [cx + 1, cz + o] as [number, number]), east, [SEA_BOTTOM, SEA_BOTTOM, SEA_BOTTOM, SEA_BOTTOM], [1, 0, 0]);
      }
      if (!sm.cell(cx, cz + 1).open) {
        const south = [0, 1, 2, 3].map((i) => hgt[i]![3]!);
        seam(buf, OFF.map((o) => [cx + o, cz + 1] as [number, number]), south, [SEA_BOTTOM, SEA_BOTTOM, SEA_BOTTOM, SEA_BOTTOM], [0, 0, 1]);
      }
    }
  }
  return buf;
}

