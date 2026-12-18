import { drawing, type FlatPart } from "@minik/core";
import { bounds, cellRgb, TONES, type Mesh as GeoMesh } from "@minik/geo";
import type { PartPattern } from "@minik/schema";

/**
 * Creation overlays (docs/14 §3.7, §3.8, §3.17.2 step 9): prints (Drawing Board) and parametric
 * patterns are drawn outside the palette atlas, as thin triangles pushed slightly out from the part.
 * Pure and deterministic (no Babylon): gives the same output in the worker and on the main thread.
 *
 * - Print: a square plate in the middle of the part's local "front" face (-Z); drawings (<= 8) are
 *   packed into a 256x256 atlas (64x64 tiles). The editor and the island use the same face.
 * - Pattern: the part's triangles are mapped in local space by box projection (dominant axis) onto a
 *   64x64 mask texture with a period; the color is the vertex color. The mask texture is fixed for
 *   the 4 types (`patternMask`).
 */

export const PRINT_ATLAS_PX = 256;
export const PRINT_TILE_PX = 64;
export const PRINT_SLOTS = 8;
/** The overlay sits this far (m) outside the surface (avoids z-fighting). */
const LIFT_M = 0.004;
const M_PER_U = 1 / 16;
const DEG = Math.PI / 180;

/** Overlay mesh: geo winding; `colors` are per-vertex RGBA (0..1). */
export interface OverlayGeo {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
}

export const EMPTY_OVERLAY: OverlayGeo = { positions: new Float32Array(0), normals: new Float32Array(0), uvs: new Float32Array(0), colors: new Float32Array(0), indices: new Uint32Array(0) };

export const overlayTris = (o: OverlayGeo | null | undefined): number => (o ? o.indices.length / 3 : 0);

/** Palette index (hue * 4 + value - 1) -> RGB 0..255. */
export function paletteRgb(ix: number): [number, number, number] {
  const tone = Math.floor(ix / 4) % TONES.length;
  return cellRgb(tone, ix % 4);
}

// --- Print atlas ------------------------------------------------------------------------

export interface PrintAtlas {
  /** RGBA, row 0 at the top (UV v grows downward). */
  rgba: Uint8Array;
  /** Drawing text -> tile index. */
  slots: Map<string, number>;
}

/** Print atlas: drawing texts in order of first appearance (<= 8). A broken drawing's tile stays empty. */
export function buildPrintAtlas(datas: readonly string[]): PrintAtlas | null {
  const slots = new Map<string, number>();
  for (const d of datas) if (!slots.has(d) && slots.size < PRINT_SLOTS) slots.set(d, slots.size);
  if (slots.size === 0) return null;
  const rgba = new Uint8Array(PRINT_ATLAS_PX * PRINT_ATLAS_PX * 4);
  const cache = new Map<number, [number, number, number]>();
  for (const [data, slot] of slots) {
    const px = drawing.decodeDrawing(data);
    if (!px) continue;
    const ox = (slot % 4) * PRINT_TILE_PX;
    const oy = Math.floor(slot / 4) * PRINT_TILE_PX;
    for (let y = 0; y < PRINT_TILE_PX; y++) {
      for (let x = 0; x < PRINT_TILE_PX; x++) {
        const v = px[y * PRINT_TILE_PX + x]!;
        if (v < 0) continue;
        let c = cache.get(v);
        if (!c) {
          c = paletteRgb(v);
          cache.set(v, c);
        }
        const o = ((oy + y) * PRINT_ATLAS_PX + ox + x) * 4;
        rgba[o] = c[0];
        rgba[o + 1] = c[1];
        rgba[o + 2] = c[2];
        rgba[o + 3] = 255;
      }
    }
  }
  return { rgba, slots };
}

/** Square print plate on the part's front face (-Z); in local space (scale + tilt applied, no yaw). */
export function printQuad(local: GeoMesh, slot: number): OverlayGeo | null {
  if (local.positions.length === 0) return null;
  return printFace(bounds(local), slot);
}

/** Square print plate on the box's front face (-Z) (m). */
export function printFace(b: { min: readonly number[]; max: readonly number[] }, slot: number): OverlayGeo | null {
  const w = b.max[0]! - b.min[0]!;
  const h = b.max[1]! - b.min[1]!;
  const size = Math.min(w, h) * 0.92;
  if (!(size > 0.01)) return null;
  const cx = (b.min[0]! + b.max[0]!) / 2;
  const cy = (b.min[1]! + b.max[1]!) / 2;
  const z = b.min[2]! - LIFT_M;
  const x0 = cx - size / 2;
  const x1 = cx + size / 2;
  const y0 = cy - size / 2;
  const y1 = cy + size / 2;
  const px = 0.5 / PRINT_ATLAS_PX;
  const u0 = ((slot % 4) * PRINT_TILE_PX) / PRINT_ATLAS_PX + px;
  const u1 = ((slot % 4) * PRINT_TILE_PX + PRINT_TILE_PX) / PRINT_ATLAS_PX - px;
  const v0 = (Math.floor(slot / 4) * PRINT_TILE_PX) / PRINT_ATLAS_PX + px;
  const v1 = (Math.floor(slot / 4) * PRINT_TILE_PX + PRINT_TILE_PX) / PRINT_ATLAS_PX - px;
  // Order: bottom-left, top-left, top-right, bottom-right (geo winding: cross product along the normal -Z).
  return {
    positions: new Float32Array([x0, y0, z, x0, y1, z, x1, y1, z, x1, y0, z]),
    normals: new Float32Array([0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1]),
    uvs: new Float32Array([u0, v1, u0, v0, u1, v0, u1, v1]),
    colors: new Float32Array(16).fill(1),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  };
}

// --- Pattern -----------------------------------------------------------------------------

export const PATTERN_KINDS = [1, 2, 3, 4] as const;
export const PATTERN_MASK_PX = 64;

/** Period (U): size 1..4 -> 2, 4, 8, 16. */
export const patternPeriodU = (size: number): number => 2 << (Math.max(1, Math.min(4, size)) - 1);

/**
 * Pattern mask (RGBA, white + alpha): 1 stripes, 2 dots, 3 checks, 4 waves. One tile = one period,
 * repeated across the texture (wrap). Alpha cutoff 0.5.
 */
export function patternMask(kind: number): Uint8Array {
  const n = PATTERN_MASK_PX;
  const out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const fx = (x + 0.5) / n;
      const fy = (y + 0.5) / n;
      const on =
        kind === 1 ? fx < 0.5 : kind === 2 ? Math.hypot(fx - 0.5, fy - 0.5) < 0.26 : kind === 3 ? fx < 0.5 === fy < 0.5 : Math.abs(fy - (0.5 + 0.22 * Math.sin(fx * Math.PI * 2))) < 0.13;
      const o = (y * n + x) * 4;
      out[o] = out[o + 1] = out[o + 2] = 255;
      out[o + 3] = on ? 255 : 0;
    }
  }
  return out;
}

/** Whether the triangle's color channel cell (hue column, value) matches the part's channel color cell. */
function cellOf(u: number, v: number): [number, number] {
  return [Math.floor(u * 16), Math.floor(v * 16) % 4];
}

/**
 * Pattern overlay of a part (local space). `colors` are the part's channel colors (palette indices); the
 * pattern only covers the triangles in the cell of channel `pat.ch` (all triangles on a single-channel part).
 */
export function patternOverlay(local: GeoMesh, pat: PartPattern, colors: readonly number[], channels: number): OverlayGeo | null {
  const P = local.positions;
  const N = local.normals;
  const U = local.uvs;
  const I = local.indices;
  if (I.length === 0) return null;
  const want = colors[pat.ch];
  const wantCell: [number, number] | null = channels > 1 && want !== undefined ? [Math.floor(want / 4) % TONES.length, want % 4] : null;
  const period = patternPeriodU(pat.size) * M_PER_U;
  const ang = pat.angle * 45 * DEG;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const [r, g, b] = paletteRgb(pat.color);
  const tris: number[] = [];
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t]!;
    if (wantCell) {
      const [cx, cv] = cellOf(U[a * 2]!, U[a * 2 + 1]!);
      if (cx !== wantCell[0] || cv !== wantCell[1]) continue;
    }
    tris.push(t);
  }
  const n = tris.length;
  if (n === 0) return null;
  const pos = new Float32Array(n * 9);
  const nrm = new Float32Array(n * 9);
  const uv = new Float32Array(n * 6);
  const col = new Float32Array(n * 12);
  const idx = new Uint32Array(n * 3);
  let w = 0;
  for (const t of tris) {
    const i0 = I[t]!;
    const i1 = I[t + 1]!;
    const i2 = I[t + 2]!;
    const ax = P[i1 * 3]! - P[i0 * 3]!;
    const ay = P[i1 * 3 + 1]! - P[i0 * 3 + 1]!;
    const az = P[i1 * 3 + 2]! - P[i0 * 3 + 2]!;
    const bx = P[i2 * 3]! - P[i0 * 3]!;
    const by = P[i2 * 3 + 1]! - P[i0 * 3 + 1]!;
    const bz = P[i2 * 3 + 2]! - P[i0 * 3 + 2]!;
    let fx = ay * bz - az * by;
    let fy = az * bx - ax * bz;
    let fz = ax * by - ay * bx;
    const len = Math.hypot(fx, fy, fz);
    if (len < 1e-12) {
      // Degenerate triangle: fall back to the vertex normal.
      fx = N[i0 * 3]!;
      fy = N[i0 * 3 + 1]!;
      fz = N[i0 * 3 + 2]!;
    } else {
      fx /= len;
      fy /= len;
      fz /= len;
    }
    const ux = Math.abs(fx);
    const uy = Math.abs(fy);
    const uz = Math.abs(fz);
    const axis = ux >= uy && ux >= uz ? 0 : uy >= uz ? 1 : 2;
    const vs = [i0, i1, i2];
    for (let k = 0; k < 3; k++) {
      const vi = vs[k]!;
      const px = P[vi * 3]!;
      const py = P[vi * 3 + 1]!;
      const pz = P[vi * 3 + 2]!;
      const o = w * 3 + k * 3;
      pos[o] = px + fx * LIFT_M;
      pos[o + 1] = py + fy * LIFT_M;
      pos[o + 2] = pz + fz * LIFT_M;
      nrm[o] = N[vi * 3]!;
      nrm[o + 1] = N[vi * 3 + 1]!;
      nrm[o + 2] = N[vi * 3 + 2]!;
      const s = axis === 0 ? pz : px;
      const q = axis === 1 ? pz : py;
      const su = (s * ca - q * sa) / period;
      const sv = (s * sa + q * ca) / period;
      uv[(w + k) * 2] = su;
      uv[(w + k) * 2 + 1] = sv;
      const c = (w + k) * 4;
      col[c] = r / 255;
      col[c + 1] = g / 255;
      col[c + 2] = b / 255;
      col[c + 3] = 1;
    }
    idx[w] = w;
    idx[w + 1] = w + 1;
    idx[w + 2] = w + 2;
    w += 3;
  }
  return { positions: pos, normals: nrm, uvs: uv, colors: col, indices: idx };
}

// --- Placement and merging ----------------------------------------------------------

export interface PlacedOverlay {
  geo: OverlayGeo;
  pos: readonly [number, number, number];
  yaw: number;
}

/** Yaw (degrees, core convention: x' = x cos + z sin, z' = z cos - x sin) + translation (m); merges the overlays. */
export function mergeOverlays(list: readonly PlacedOverlay[]): OverlayGeo | null {
  let nv = 0;
  let ni = 0;
  for (const it of list) {
    nv += it.geo.positions.length / 3;
    ni += it.geo.indices.length;
  }
  if (ni === 0) return null;
  const p = new Float32Array(nv * 3);
  const nrm = new Float32Array(nv * 3);
  const uv = new Float32Array(nv * 2);
  const col = new Float32Array(nv * 4);
  const ix = new Uint32Array(ni);
  let v = 0;
  let i = 0;
  for (const it of list) {
    const g = it.geo;
    const c = Math.cos(it.yaw * DEG);
    const s = Math.sin(it.yaw * DEG);
    const count = g.positions.length / 3;
    for (let k = 0; k < count; k++) {
      const a = k * 3;
      const d = (v + k) * 3;
      const x = g.positions[a]!;
      const z = g.positions[a + 2]!;
      p[d] = it.pos[0] + x * c + z * s;
      p[d + 1] = it.pos[1] + g.positions[a + 1]!;
      p[d + 2] = it.pos[2] + z * c - x * s;
      const nx = g.normals[a]!;
      const nz = g.normals[a + 2]!;
      nrm[d] = nx * c + nz * s;
      nrm[d + 1] = g.normals[a + 1]!;
      nrm[d + 2] = nz * c - nx * s;
    }
    uv.set(g.uvs, v * 2);
    col.set(g.colors, v * 4);
    for (let t = 0; t < g.indices.length; t++) ix[i + t] = g.indices[t]! + v;
    v += count;
    i += g.indices.length;
  }
  return { positions: p, normals: nrm, uvs: uv, colors: col, indices: ix };
}

/** All overlays of a part (local space): print (if any) and pattern. */
export interface PartOverlays {
  print: OverlayGeo | null;
  pattern: OverlayGeo | null;
  patternKind: number;
}

export function partOverlays(part: FlatPart, local: GeoMesh, atlas: PrintAtlas | null, channels: number): PartOverlays {
  const slot = part.drawing !== undefined && atlas ? atlas.slots.get(part.drawing) : undefined;
  return {
    print: slot !== undefined ? printQuad(local, slot) : null,
    pattern: part.pattern ? patternOverlay(local, part.pattern, part.colors, channels) : null,
    patternKind: part.pattern?.kind ?? 0,
  };
}

/** Overlays of a cluster: a single print overlay + one overlay per pattern type. */
export interface OverlaySet {
  print: OverlayGeo | null;
  patterns: Array<{ kind: number; geo: OverlayGeo }>;
}

export const EMPTY_SET: OverlaySet = { print: null, patterns: [] };

export class OverlayCollector {
  private readonly prints: PlacedOverlay[] = [];
  private readonly patterns = new Map<number, PlacedOverlay[]>();

  add(o: PartOverlays, pos: readonly [number, number, number], yaw: number): void {
    if (o.print) this.prints.push({ geo: o.print, pos, yaw });
    if (o.pattern) {
      const list = this.patterns.get(o.patternKind) ?? [];
      list.push({ geo: o.pattern, pos, yaw });
      this.patterns.set(o.patternKind, list);
    }
  }

  build(): OverlaySet {
    const patterns: OverlaySet["patterns"] = [];
    for (const kind of [...this.patterns.keys()].sort((a, b) => a - b)) {
      const geo = mergeOverlays(this.patterns.get(kind)!);
      if (geo) patterns.push({ kind, geo });
    }
    return { print: mergeOverlays(this.prints), patterns };
  }
}

export const setTris = (s: OverlaySet): number => overlayTris(s.print) + s.patterns.reduce((n, p) => n + overlayTris(p.geo), 0);

export function overlayBuffers(s: OverlaySet): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  const add = (o: OverlayGeo | null) => {
    if (!o) return;
    for (const a of [o.positions, o.normals, o.uvs, o.colors, o.indices]) if (a.buffer instanceof ArrayBuffer && a.byteLength > 0) out.push(a.buffer);
  };
  add(s.print);
  for (const p of s.patterns) add(p.geo);
  return out;
}
