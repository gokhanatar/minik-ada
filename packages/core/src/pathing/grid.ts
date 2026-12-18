/**
 * Pathfinding grid (docs/20 §3.4). Pure data: only integers and typed arrays; knows nothing about the DOM,
 * the state tree or content. That is why it can be transferred to `path.worker` (docs/46 §3.6).
 *
 * The grid is a derived index (never saved). Cell cost 0 = unwalkable. A `parcelVer` is kept per
 * parcel: when a cell changes only that parcel's version increments; the path cache is invalidated by
 * these versions (dirty-region refresh).
 */

export const PARCEL_CELLS = 8;

/** Cell costs (docs/20 §3.4, §8). */
export const COST = {
  BLOCKED: 0,
  PATH: 12,
  GRASS: 16,
  SAND: 20,
  PLANT: 24,
  RAMP: 8,
} as const;

/** Cheapest walkable cell: the heuristic is scaled by this (admissibility). */
export const MIN_COST = COST.PATH;

/** Step length (U): straight 16, diagonal ~16 x 1.414. */
export const STEP_U = 16;
export const DIAG_U = 23;

export interface GridBounds {
  /** Parcel range (inclusive). 1.0: -3..2 (48 x 48 cells). */
  px0: number;
  px1: number;
  pz0: number;
  pz1: number;
}

export const BOUNDS_1_0: GridBounds = { px0: -3, px1: 2, pz0: -3, pz1: 2 };

export interface NavGrid {
  /** Smallest cell coordinate. */
  readonly x0: number;
  readonly z0: number;
  readonly w: number;
  readonly h: number;
  readonly cost: Uint8Array;
  readonly px0: number;
  readonly pz0: number;
  readonly pw: number;
  readonly ph: number;
  readonly parcelVer: Uint32Array;
  /** Terrain level (-1..3) and ramp code (0 none, 1 north K, 2 east D, 3 south G, 4 west B; docs/17 §3.3, §3.7). */
  readonly level: Int8Array;
  readonly ramp: Uint8Array;
  /** Incremented when any cell changes (for unreachable cache entries). */
  version: number;
}

export type Cell = readonly [cx: number, cz: number];

export function createGrid(bounds: GridBounds = BOUNDS_1_0): NavGrid {
  const pw = bounds.px1 - bounds.px0 + 1;
  const ph = bounds.pz1 - bounds.pz0 + 1;
  const w = pw * PARCEL_CELLS;
  const h = ph * PARCEL_CELLS;
  return {
    x0: bounds.px0 * PARCEL_CELLS,
    z0: bounds.pz0 * PARCEL_CELLS,
    w,
    h,
    cost: new Uint8Array(w * h),
    px0: bounds.px0,
    pz0: bounds.pz0,
    pw,
    ph,
    parcelVer: new Uint32Array(pw * ph),
    level: new Int8Array(w * h),
    ramp: new Uint8Array(w * h),
    version: 0,
  };
}

/** World cell -> grid index; -1 if outside the grid. */
export function cellIx(g: NavGrid, cx: number, cz: number): number {
  const x = cx - g.x0;
  const z = cz - g.z0;
  if (x < 0 || z < 0 || x >= g.w || z >= g.h) return -1;
  return z * g.w + x;
}

export function cellXZ(g: NavGrid, ix: number): [number, number] {
  return [(ix % g.w) + g.x0, Math.floor(ix / g.w) + g.z0];
}

export function walkable(g: NavGrid, ix: number): boolean {
  return ix >= 0 && g.cost[ix]! > 0;
}

export function walkableAt(g: NavGrid, cx: number, cz: number): boolean {
  return walkable(g, cellIx(g, cx, cz));
}

/** `parcelVer` index of the parcel containing the index. */
export function parcelSlot(g: NavGrid, ix: number): number {
  const x = ix % g.w;
  const z = Math.floor(ix / g.w);
  return Math.floor(z / PARCEL_CELLS) * g.pw + Math.floor(x / PARCEL_CELLS);
}

/** Writes the cost; if it changed, the parcel and grid versions increment. Returns whether it changed. */
export function setCost(g: NavGrid, ix: number, cost: number): boolean {
  const c = Math.max(0, Math.min(255, cost | 0));
  if (g.cost[ix] === c) return false;
  g.cost[ix] = c;
  const p = parcelSlot(g, ix);
  g.parcelVer[p] = (g.parcelVer[p]! + 1) >>> 0;
  g.version++;
  return true;
}

/** Writes terrain level/ramp (terrain hook); if changed, the versions increment. */
export function setTerrainCell(g: NavGrid, ix: number, level: number, ramp: number): boolean {
  if (g.level[ix] === level && g.ramp[ix] === ramp) return false;
  g.level[ix] = level;
  g.ramp[ix] = ramp;
  const p = parcelSlot(g, ix);
  g.parcelVer[p] = (g.parcelVer[p]! + 1) >>> 0;
  g.version++;
  return true;
}

const RAMP_D: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/**
 * Height transition (docs/17 §3.7): same level is free; a difference of 1 only along the ramp's axis
 * (the lower cell is a ramp rising in that direction); no side entry onto a ramp; on a diagonal step all four cells are the same level and ramp-free.
 */
export function heightStep(g: NavGrid, a: number, b: number, dx: number, dz: number): boolean {
  const la = g.level[a]!;
  const lb = g.level[b]!;
  const ra = g.ramp[a]!;
  const rb = g.ramp[b]!;
  if (dx !== 0 && dz !== 0) {
    if (ra || rb || la !== lb) return false;
    const ax = a % g.w;
    const az = (a / g.w) | 0;
    const s1 = az * g.w + ax + dx;
    const s2 = (az + dz) * g.w + ax;
    return !g.ramp[s1] && !g.ramp[s2] && g.level[s1] === la && g.level[s2] === la;
  }
  if (!ra && !rb) return la === lb;
  if (ra) {
    const [rx, rz] = RAMP_D[ra]!;
    if (dx === rx && dz === rz) return rb ? false : lb === la + 1;
    if (dx === -rx && dz === -rz) return rb ? rb === ra && lb === la - 1 : lb === la;
    return false;
  }
  const [rx, rz] = RAMP_D[rb]!;
  if (dx === rx && dz === rz) return la === lb;
  if (dx === -rx && dz === -rz) return la === lb + 1;
  return false;
}

/** Diagonal step cost: x 1.414 (16 -> 23, 12 -> 17, 24 -> 34). */
export const diagCost = (c: number) => (c * 181 + 64) >> 7;

/** Octile distance x cheapest cell cost (docs/20 §3.4 heuristic). */
export function octile(ax: number, az: number, bx: number, bz: number): number {
  const dx = Math.abs(ax - bx);
  const dz = Math.abs(az - bz);
  const lo = Math.min(dx, dz);
  return MIN_COST * (Math.max(dx, dz) - lo) + diagCost(MIN_COST) * lo;
}

/** 8 neighbors: straight first, then diagonal (fixed order -> deterministic result). */
export const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/** Whether the step `a` -> `a + d` is allowed: the target is walkable, and on a diagonal both orthogonal neighbors too (no corner cutting). */
export function canStep(g: NavGrid, ax: number, az: number, dx: number, dz: number): boolean {
  if (!walkableAt(g, ax + dx, az + dz)) return false;
  if (dx !== 0 && dz !== 0 && !(walkableAt(g, ax + dx, az) && walkableAt(g, ax, az + dz))) return false;
  const a = cellIx(g, ax, az);
  return a < 0 || heightStep(g, a, cellIx(g, ax + dx, az + dz), dx, dz);
}
