import { CELL_U, PARCEL_CELLS, type Spatial } from "@minik/schema";
import { rotY } from "../../shared/fixed";

/**
 * Placement geometry (docs/15 §3.2, §3.4.5). Everything stored is an integer; derived
 * boxes are computed in D2 (double-resolution) space with Q14 trigonometry. Collision boxes
 * are boxes in world space with the vertical axis aligned to Y, rotated only by yaw.
 */

export interface Transform {
  pos: [number, number, number];
  yaw: number;
  scale: [number, number, number];
}

/** Yaw-OBB in D2 space: 4 corners (xz) + y range. */
export interface WorldBox {
  xs: [number, number, number, number];
  zs: [number, number, number, number];
  y0: number;
  y1: number;
  /** D2 volume (area x height). */
  vol: number;
  yaw: number;
}

export interface WorldShape {
  boxes: WorldBox[];
  cells: number[]; // packed cell keys
  /** Combined AABB of the boxes (D2), for the broad phase. */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const OFFSET = 1 << 15;
export const cellKey = (cx: number, cz: number) => (cx + OFFSET) * 65536 + (cz + OFFSET);
export const cellOf = (key: number): [number, number] => [Math.floor(key / 65536) - OFFSET, (key % 65536) - OFFSET];
export const parcelOfCell = (c: number) => Math.floor(c / PARCEL_CELLS);

const sc = (v: number, q: number) => Math.floor((v * q) / 4);

/** Definition + transform -> world shape. */
export function worldShape(sp: Spatial, t: Transform): WorldShape {
  const [qx, qy, qz] = t.scale;
  const boxes: WorldBox[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const b of sp.collision) {
    let c2x: number;
    let c2z: number;
    let hx: number;
    let hz: number;
    let y0: number;
    let y1: number;
    let byaw = 0;
    if ("min" in b) {
      const sx = Math.max(1, sc(b.size[0], qx));
      const sy = Math.max(1, sc(b.size[1], qy));
      const sz = Math.max(1, sc(b.size[2], qz));
      c2x = 2 * sc(b.min[0], qx) + sx;
      c2z = 2 * sc(b.min[2], qz) + sz;
      hx = sx;
      hz = sz;
      y0 = sc(b.min[1], qy);
      y1 = y0 + sy;
    } else {
      c2x = 2 * sc(b.c[0], qx);
      c2z = 2 * sc(b.c[2], qz);
      hx = 2 * Math.max(1, sc(b.half[0], qx));
      hz = 2 * Math.max(1, sc(b.half[2], qz));
      const hy = Math.max(1, sc(b.half[1], qy));
      y0 = sc(b.c[1], qy) - hy;
      y1 = sc(b.c[1], qy) + hy;
      byaw = b.yaw;
    }
    const yaw = (t.yaw + byaw) % 360;
    const [wcx, wcz] = rotY(c2x, c2z, t.yaw);
    const cx = wcx + 2 * t.pos[0];
    const cz = wcz + 2 * t.pos[2];
    const xs: [number, number, number, number] = [0, 0, 0, 0];
    const zs: [number, number, number, number] = [0, 0, 0, 0];
    const corners: Array<[number, number]> = [
      [-hx, -hz],
      [hx, -hz],
      [hx, hz],
      [-hx, hz],
    ];
    corners.forEach(([lx, lz], i) => {
      const [rx, rz] = rotY(lx, lz, yaw);
      xs[i] = cx + rx;
      zs[i] = cz + rz;
      minX = Math.min(minX, xs[i]!);
      maxX = Math.max(maxX, xs[i]!);
      minZ = Math.min(minZ, zs[i]!);
      maxZ = Math.max(maxZ, zs[i]!);
    });
    const Y0 = 2 * (t.pos[1] + y0);
    const Y1 = 2 * (t.pos[1] + y1);
    boxes.push({ xs, zs, y0: Y0, y1: Y1, vol: 4 * hx * hz * (Y1 - Y0), yaw });
  }
  return { boxes, cells: footprintCells(sp, t), minX, maxX, minZ, maxZ };
}

/** Footprint cells (world cell keys); conservative for yaw that is not a multiple of 90. */
export function footprintCells(sp: Spatial, t: Transform): number[] {
  const fp = sp.footprint;
  const ox = fp.origin ? fp.origin[0] : -(fp.w * CELL_U) / 2;
  const oz = fp.origin ? fp.origin[1] : -(fp.d * CELL_U) / 2;
  const out = new Set<number>();
  for (let z = 0; z < fp.d; z++) {
    const row = fp.mask?.[z];
    for (let x = 0; x < fp.w; x++) {
      if (row !== undefined && row[x] !== "1") continue;
      const lx0 = ox + x * CELL_U;
      const lz0 = oz + z * CELL_U;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [lx, lz] of [
        [lx0, lz0],
        [lx0 + CELL_U, lz0],
        [lx0 + CELL_U, lz0 + CELL_U],
        [lx0, lz0 + CELL_U],
      ] as const) {
        const [rx, rz] = rotY(lx, lz, t.yaw);
        minX = Math.min(minX, rx + t.pos[0]);
        maxX = Math.max(maxX, rx + t.pos[0]);
        minZ = Math.min(minZ, rz + t.pos[2]);
        maxZ = Math.max(maxZ, rz + t.pos[2]);
      }
      for (let cx = Math.floor(minX / CELL_U); cx < Math.ceil(maxX / CELL_U); cx++) {
        for (let cz = Math.floor(minZ / CELL_U); cz < Math.ceil(maxZ / CELL_U); cz++) out.add(cellKey(cx, cz));
      }
    }
  }
  return [...out].sort((a, b) => a - b);
}

function project(b: WorldBox, ax: number, az: number): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < 4; i++) {
    const p = b.xs[i]! * ax + b.zs[i]! * az;
    if (p < lo) lo = p;
    if (p > hi) hi = p;
  }
  return [lo, hi];
}

/** 2D SAT + y range. `tol` is the touch allowance in D2 units (docs/15: 1 U = 2). */
export function boxesIntersect(a: WorldBox, b: WorldBox, tol: number): boolean {
  if (a.y1 - tol <= b.y0 || b.y1 - tol <= a.y0) return false;
  for (const box of [a, b]) {
    for (let i = 0; i < 2; i++) {
      const ex = box.xs[i + 1]! - box.xs[i]!;
      const ez = box.zs[i + 1]! - box.zs[i]!;
      const len = Math.hypot(ex, ez) || 1;
      const ax = -ez / len;
      const az = ex / len;
      const [a0, a1] = project(a, ax, az);
      const [b0, b1] = project(b, ax, az);
      if (a1 - tol <= b0 || b1 - tol <= a0) return false;
    }
  }
  return true;
}

type P2 = [number, number];

function clip(poly: P2[], a: P2, b: P2): P2[] {
  const out: P2[] = [];
  const side = (p: P2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    const sp = side(p);
    const sq = side(q);
    if (sp >= 0) out.push(p);
    if (sp >= 0 !== sq >= 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

const area = (poly: P2[]) => {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    s += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(s) / 2;
};

const ccw = (b: WorldBox): P2[] => {
  const pts: P2[] = [0, 1, 2, 3].map((i) => [b.xs[i]!, b.zs[i]!]);
  return area2(pts) < 0 ? pts.reverse() : pts;
};
const area2 = (pts: P2[]) => {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    s += p[0] * q[1] - q[0] * p[1];
  }
  return s;
};

/** Intersection volume (D2^3); for the ratio computation after the narrow phase passes (docs/15 §3.4.5 step 3). */
export function intersectionVolume(a: WorldBox, b: WorldBox): number {
  const yo = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  if (yo <= 0) return 0;
  let poly = ccw(a);
  const pb = ccw(b);
  for (let i = 0; i < 4 && poly.length > 0; i++) poly = clip(poly, pb[i]!, pb[(i + 1) % 4]!);
  return poly.length < 3 ? 0 : area(poly) * yo;
}

/** Whether a spatial occupies cells (OCCUPIED rule, docs/15 §3.6). */
export function occupiesCells(sp: Spatial): boolean {
  return sp.layer <= 1 || sp.overlapClass === "building";
}
