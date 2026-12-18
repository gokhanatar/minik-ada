import { PARCEL_CELLS, type Island, type SaveRoot } from "@minik/schema";

/**
 * Terrain read model (docs/17 §4, docs/47 §4.2.6): chunk encoding and cell queries.
 * Used by both the terrain system (writes) and the placement validator (reads); since systems
 * cannot import each other, it lives in the shared layer (same pattern as shared/progression).
 *
 * Save format: one `TerrainChunk` per parcel: 64 cells, `i = lz * 8 + lx`.
 * - `height`: 3 bits per cell (level + 1, 0..4), packed LSB first, 24 bytes base64.
 * - `paint`: 1 byte per cell (base | top << 4), RLE as (count, value) pairs + base64.
 * - `ramps`: `(cell << 2) | direction` (0 north K, 1 east D, 2 south G, 3 west B), ascending; field absent if there are no ramps.
 * An open parcel without a chunk is the default (level 0, grass). Closed parcels and out-of-area cells are sea.
 */

export type TerrainChunk = Island["terrain"][number];

/** 1 seviye = 8 U = 0.5 m (docs/17 K8). */
export const TERRAIN_STEP_U = 8;
export const WATER_SURFACE_U = -4;
export const WATER_FLOOR_U = -8;
export const LEVEL_WATER = -1;
export const LEVEL_MAX = 3;
export const CHUNK_CELLS = PARCEL_CELLS * PARCEL_CELLS;

/** Ramp exit direction codes (docs/17 §4: 0 none, 1 north K, 2 east D, 3 south G, 4 west B). x = east, z = south (docs/47 §3.1). */
export const RAMP_NONE = 0;
export const RAMP_N = 1;
export const RAMP_E = 2;
export const RAMP_S = 3;
export const RAMP_W = 4;
export const RAMP_STEP: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** Paint tables: the index is written to the save, the ID stays fixed (append-only). */
export const PAINT_BASE_IDS = [
  "paint.base.grass",
  "paint.base.drygrass",
  "paint.base.sand",
  "paint.base.soil",
  "paint.base.rock",
  "paint.base.gravel",
  "paint.base.moss",
  "paint.base.snow",
] as const;
export const PAINT_OVER_IDS = [null, "paint.over.path", "paint.over.flowers", "paint.over.leaves", "paint.over.pebbles"] as const;
/** Base paint overflow priority, in index order (higher dominates): snow > moss > grass > dry grass > soil > gravel > sand > rock. */
export const PAINT_BASE_PRIORITY: readonly number[] = [5, 4, 1, 3, 0, 2, 6, 7];

export const paintByte = (base: number, over: number) => (base & 15) | ((over & 15) << 4);
export const paintBase = (b: number) => b & 15;
export const paintOver = (b: number) => (b >> 4) & 15;

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_INV = (() => {
  const t = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) t[B64.charCodeAt(i)] = i;
  return t;
})();

export function toBase64(bytes: ArrayLike<number>): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]!;
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63]! : "=";
    out += i + 2 < bytes.length ? B64[n & 63]! : "=";
  }
  return out;
}

/** Non-canonical input (wrong padding, stray bits) returns null: so a round trip stays byte-identical. */
export function fromBase64(s: string): Uint8Array | null {
  if (s.length % 4 !== 0) return null;
  const pad = s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0;
  const out = new Uint8Array((s.length / 4) * 3 - pad);
  let o = 0;
  for (let i = 0; i < s.length; i += 4) {
    const v: number[] = [];
    for (let k = 0; k < 4; k++) {
      const ch = s.charCodeAt(i + k);
      if (ch === 61 && i + 4 === s.length && k >= 4 - pad) {
        v.push(0);
        continue;
      }
      const d = ch < 128 ? B64_INV[ch]! : -1;
      if (d < 0) return null;
      v.push(d);
    }
    const n = (v[0]! << 18) | (v[1]! << 12) | (v[2]! << 6) | v[3]!;
    out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return toBase64(out) === s ? out : null;
}

/** Decoded chunk: level -1..3, paint byte, ramp code. `repaired`: a corrupt value was reset to the default. */
export interface ChunkCells {
  readonly h: Int8Array;
  readonly paint: Uint8Array;
  readonly ramp: Uint8Array;
  readonly repaired: boolean;
}

export function emptyCells(): { h: Int8Array; paint: Uint8Array; ramp: Uint8Array } {
  return { h: new Int8Array(CHUNK_CELLS), paint: new Uint8Array(CHUNK_CELLS), ramp: new Uint8Array(CHUNK_CELLS) };
}

export function encodeHeights(h: ArrayLike<number>): string {
  const bytes = new Uint8Array((CHUNK_CELLS * 3) / 8);
  for (let i = 0; i < CHUNK_CELLS; i++) {
    const v = (h[i]! + 1) & 7;
    for (let b = 0; b < 3; b++) if (v & (1 << b)) bytes[(i * 3 + b) >> 3]! |= 1 << ((i * 3 + b) & 7);
  }
  return toBase64(bytes);
}

/** An out-of-range value (5..7) is reset to level 0 (docs/17 §5). */
export function decodeHeights(s: string): { h: Int8Array; repaired: boolean } | null {
  const bytes = fromBase64(s);
  if (!bytes || bytes.length !== (CHUNK_CELLS * 3) / 8) return null;
  const h = new Int8Array(CHUNK_CELLS);
  let repaired = false;
  for (let i = 0; i < CHUNK_CELLS; i++) {
    let v = 0;
    for (let b = 0; b < 3; b++) if (bytes[(i * 3 + b) >> 3]! & (1 << ((i * 3 + b) & 7))) v |= 1 << b;
    if (v > LEVEL_MAX + 1) {
      repaired = true;
      v = 1;
    }
    h[i] = v - 1;
  }
  return { h, repaired };
}

export function encodePaint(p: ArrayLike<number>): string {
  const out: number[] = [];
  let i = 0;
  while (i < CHUNK_CELLS) {
    const v = p[i]! & 255;
    let n = 1;
    while (i + n < CHUNK_CELLS && (p[i + n]! & 255) === v) n++;
    out.push(n, v);
    i += n;
  }
  return toBase64(out);
}

/** An unknown paint index and corrupt RLE are reset to grass (docs/17 §5). */
export function decodePaint(s: string): { paint: Uint8Array; repaired: boolean } {
  const paint = new Uint8Array(CHUNK_CELLS);
  const bytes = fromBase64(s);
  if (!bytes || bytes.length % 2 !== 0) return { paint, repaired: true };
  let i = 0;
  let repaired = false;
  let prev = -1;
  for (let k = 0; k < bytes.length; k += 2) {
    const n = bytes[k]!;
    let v = bytes[k + 1]!;
    if (n === 0 || i + n > CHUNK_CELLS || v === prev) repaired = true;
    prev = v;
    if (paintBase(v) >= PAINT_BASE_IDS.length || paintOver(v) >= PAINT_OVER_IDS.length) {
      repaired = true;
      v = 0;
    }
    for (let j = 0; j < n && i < CHUNK_CELLS; j++) paint[i++] = v;
  }
  if (i !== CHUNK_CELLS) repaired = true;
  return { paint, repaired };
}

export function encodeRamps(ramp: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < CHUNK_CELLS; i++) if (ramp[i]! > 0) out.push((i << 2) | (ramp[i]! - 1));
  return out;
}

export function decodeRamps(list: readonly number[] | undefined): { ramp: Uint8Array; repaired: boolean } {
  const ramp = new Uint8Array(CHUNK_CELLS);
  let repaired = false;
  let last = -1;
  for (const e of list ?? []) {
    if (!Number.isInteger(e) || e < 0 || e > 255 || e <= last) {
      repaired = true;
      continue;
    }
    last = e;
    ramp[e >> 2] = (e & 3) + 1;
  }
  return { ramp, repaired };
}

/** Field order matches the schema (px, pz, height, paint, ramps): MessagePack output stays byte-identical. */
export function encodeChunk(px: number, pz: number, cells: { h: ArrayLike<number>; paint: ArrayLike<number>; ramp: ArrayLike<number> }): TerrainChunk {
  const ramps = encodeRamps(cells.ramp);
  const c: TerrainChunk = { px, pz, height: encodeHeights(cells.h), paint: encodePaint(cells.paint) };
  if (ramps.length) c.ramps = ramps;
  return c;
}

const decodeCache = new WeakMap<TerrainChunk, ChunkCells>();

export function decodeChunk(c: TerrainChunk): ChunkCells {
  const hit = decodeCache.get(c);
  if (hit) return hit;
  const hd = decodeHeights(c.height);
  const pd = decodePaint(c.paint);
  const rd = decodeRamps(c.ramps);
  const h = hd?.h ?? new Int8Array(CHUNK_CELLS);
  const ramp = rd.ramp;
  let repaired = !hd || hd.repaired || pd.repaired || rd.repaired;
  // A water cell has no ramp or top paint; if present in the save, they are dropped.
  for (let i = 0; i < CHUNK_CELLS; i++) {
    if (h[i]! < 0 && (ramp[i] || paintOver(pd.paint[i]!))) {
      ramp[i] = 0;
      pd.paint[i] = paintBase(pd.paint[i]!);
      repaired = true;
    }
  }
  const out: ChunkCells = { h, paint: pd.paint, ramp, repaired };
  decodeCache.set(c, out);
  return out;
}

export function isDefaultCells(cells: { h: ArrayLike<number>; paint: ArrayLike<number>; ramp: ArrayLike<number> }): boolean {
  for (let i = 0; i < CHUNK_CELLS; i++) if (cells.h[i] !== 0 || cells.paint[i] !== 0 || cells.ramp[i] !== 0) return false;
  return true;
}

export const parcelOf = (c: number) => Math.floor(c / PARCEL_CELLS);
export const localOf = (c: number) => c - parcelOf(c) * PARCEL_CELLS;
export const chunkKey = (px: number, pz: number) => `${px},${pz}`;

/** Cell read interface. The placement validator layers on top of it for the flatten preview. */
export interface TerrainRead {
  /** Whether it is an open parcel cell (otherwise sea). */
  open(cx: number, cz: number): boolean;
  /** -1 water .. 3; closed/out of area -1. */
  level(cx: number, cz: number): number;
  /** Ramp code (0 none). */
  ramp(cx: number, cz: number): number;
  /** Paint byte (base | top << 4). */
  paint(cx: number, cz: number): number;
}

class Grid implements TerrainRead {
  private readonly openSet: Set<string>;
  private readonly chunks = new Map<string, TerrainChunk>();
  constructor(island: Island) {
    this.openSet = new Set(island.parcels.map((p) => chunkKey(p.px, p.pz)));
    for (const c of island.terrain) {
      const k = chunkKey(c.px, c.pz);
      if (!this.chunks.has(k)) this.chunks.set(k, c);
    }
  }
  private at(cx: number, cz: number): { cells: ChunkCells | null; i: number } | null {
    const k = chunkKey(parcelOf(cx), parcelOf(cz));
    if (!this.openSet.has(k)) return null;
    const c = this.chunks.get(k);
    return { cells: c ? decodeChunk(c) : null, i: localOf(cz) * PARCEL_CELLS + localOf(cx) };
  }
  open(cx: number, cz: number): boolean {
    return this.openSet.has(chunkKey(parcelOf(cx), parcelOf(cz)));
  }
  level(cx: number, cz: number): number {
    const a = this.at(cx, cz);
    if (!a) return LEVEL_WATER;
    return a.cells ? a.cells.h[a.i]! : 0;
  }
  ramp(cx: number, cz: number): number {
    const a = this.at(cx, cz);
    return a?.cells ? a.cells.ramp[a.i]! : 0;
  }
  paint(cx: number, cz: number): number {
    const a = this.at(cx, cz);
    if (!a) return paintByte(2, 0); // sea floor: sand
    return a.cells ? a.cells.paint[a.i]! : 0;
  }
}

const gridCache = new WeakMap<Island, TerrainRead>();

/** The island's terrain reader (cached by island object identity; safe because state is immutable). */
export function terrainOf(island: Island): TerrainRead {
  let g = gridCache.get(island);
  if (!g) {
    g = new Grid(island);
    gridCache.set(island, g);
  }
  return g;
}

/** Terrain level of the cell (-1 water .. 3). Closed parcel and out of area -1 (sea). */
export function terrainLevelAt(root: SaveRoot, cellX: number, cellZ: number, islandIx = 0): number {
  const island = root.islands[islandIx];
  return island ? terrainOf(island).level(cellX, cellZ) : LEVEL_WATER;
}

/** Height (U) at which a ground-ruled object sits: land level x step; water surface on a water cell. */
export const groundYU = (level: number) => (level < 0 ? WATER_SURFACE_U : level * TERRAIN_STEP_U);

/** Flatten target (docs/17 §3.9): the majority level, the lower one on ties; at least 0 (flattening never creates water). */
export function majorityLevel(levels: readonly number[]): number {
  const count = new Map<number, number>();
  for (const h of levels) count.set(h, (count.get(h) ?? 0) + 1);
  let best = 0;
  let bestN = -1;
  for (const [h, n] of [...count.entries()].sort((a, b) => a[0] - b[0])) {
    if (n > bestN) {
      best = h;
      bestN = n;
    }
  }
  return Math.max(0, best);
}

/**
 * Ramp validity (docs/17 §3.3): the ramp cell is at the lower level h (land), the exit neighbor is h + 1 and
 * not a ramp/water; the entry neighbor is h, not water, and not a ramp rising in the same direction.
 */
export function rampValid(t: TerrainRead, cx: number, cz: number, dir: number): boolean {
  if (dir < RAMP_N || dir > RAMP_W || !t.open(cx, cz)) return false;
  const h = t.level(cx, cz);
  if (h < 0 || h >= LEVEL_MAX) return false;
  const [dx, dz] = RAMP_STEP[dir]!;
  const ex = cx + dx;
  const ez = cz + dz;
  if (!t.open(ex, ez) || t.level(ex, ez) !== h + 1 || t.ramp(ex, ez) !== 0) return false;
  const bx = cx - dx;
  const bz = cz - dz;
  if (!t.open(bx, bz) || t.level(bx, bz) !== h || t.ramp(bx, bz) === dir) return false;
  return true;
}
