import { CELL_U } from "@minik/schema";

/**
 * Automatic corner joining (docs/16 §3.6, plan §13 item 13). Joins are **derived**: only the piece is
 * stored in the save; the look is computed identically on every draw from the neighbor mask and is
 * passed to the recipe as the `join` parameter + a visual yaw. Collision and the save do not change.
 *
 * Mask bits (world, cell neighbors): 1 = east (+x), 2 = north (+z), 4 = west (-x), 8 = south (-z).
 * Recipe shapes are built in canonical orientation: end {E}, straight {E, W}, corner {E, N},
 * T {E, W, N}, cross all.
 */

export const JOIN_PARAM = "join";
export const JOIN_E = 1;
export const JOIN_N = 2;
export const JOIN_W = 4;
export const JOIN_S = 8;

export type JoinShape = 0 | 1 | 2 | 3 | 4 | 5;
export const JOIN_SINGLE: JoinShape = 0;
export const JOIN_END: JoinShape = 1;
export const JOIN_STRAIGHT: JoinShape = 2;
export const JOIN_CORNER: JoinShape = 3;
export const JOIN_TEE: JoinShape = 4;
export const JOIN_CROSS: JoinShape = 5;

const CANON: Record<JoinShape, number> = {
  0: 0,
  1: JOIN_E,
  2: JOIN_E | JOIN_W,
  3: JOIN_E | JOIN_N,
  4: JOIN_E | JOIN_W | JOIN_N,
  5: JOIN_E | JOIN_N | JOIN_W | JOIN_S,
};

/**
 * Rotate the mask by yaw (clockwise, seen from above). In the core/Babylon formula (x' = x cos + z sin,
 * z' = z cos - x sin), 90 degrees: east -> south -> west -> north -> east.
 */
export function rotateMask(mask: number, yaw: number): number {
  let m = mask & 15;
  for (let k = ((Math.round(yaw / 90) % 4) + 4) % 4; k > 0; k--) {
    const e = m & JOIN_E ? JOIN_S : 0;
    const s = m & JOIN_S ? JOIN_W : 0;
    const w = m & JOIN_W ? JOIN_N : 0;
    const n = m & JOIN_N ? JOIN_E : 0;
    m = e | s | w | n;
  }
  return m;
}

/** Neighbor mask -> shape + visual yaw (16 cases reduce to 6 shapes). For a single piece yaw is null: the stored yaw stays. */
export function joinShape(mask: number): { shape: JoinShape; yaw: number | null } {
  const m = mask & 15;
  if (m === 0) return { shape: JOIN_SINGLE, yaw: null };
  const bits = (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
  const opposite = m === (JOIN_E | JOIN_W) || m === (JOIN_N | JOIN_S);
  const shape: JoinShape = bits === 1 ? JOIN_END : bits === 2 ? (opposite ? JOIN_STRAIGHT : JOIN_CORNER) : bits === 3 ? JOIN_TEE : JOIN_CROSS;
  if (shape === JOIN_CROSS) return { shape, yaw: 0 };
  for (const yaw of [0, 90, 180, 270]) if (rotateMask(CANON[shape], yaw) === m) return { shape, yaw };
  return { shape: JOIN_SINGLE, yaw: null };
}

/**
 * Recipe output centers the pivot on the bounding box (geo `normalizePivot`); for shapes with arms
 * (where the box is asymmetric, except the end piece) the piece shifts from the cell center. The tips of
 * the canonical arms must be half a piece long (`halfLen`, m): the bound along the arm is set there.
 * Returns: local [dx, dz] (m).
 */
export function joinOffset(shape: JoinShape, b: { min: readonly number[]; max: readonly number[] }, halfLen: number): [number, number] {
  if (shape === JOIN_SINGLE) return [0, 0];
  const m = CANON[shape];
  const axis = (pos: boolean, neg: boolean, lo: number, hi: number) => (pos && !neg ? halfLen - hi : neg && !pos ? -halfLen - lo : 0);
  return [axis(!!(m & JOIN_E), !!(m & JOIN_W), b.min[0]!, b.max[0]!), axis(!!(m & JOIN_N), !!(m & JOIN_S), b.min[2]!, b.max[2]!)];
}

/** A joinable piece: ID (family), position (U), yaw. */
export interface JoinPiece {
  family: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const cellOf = (u: number) => Math.floor(u / CELL_U);
const key = (cx: number, cz: number, y: number) => `${cx},${cz},${y}`;
/** A piece joins if it is at a cell center and at a right angle; a freely positioned/tilted piece stays single. */
const aligned = (p: JoinPiece) => p.yaw % 90 === 0 && ((p.x % CELL_U) + CELL_U) % CELL_U === CELL_U / 2 && ((p.z % CELL_U) + CELL_U) % CELL_U === CELL_U / 2;

/**
 * Neighbor grid: cell + height -> family set. The same family (e.g. `fence`) at the same height joins;
 * different families stand side by side.
 */
export class JoinGrid {
  private readonly cells = new Map<string, Set<string>>();

  constructor(pieces: Iterable<JoinPiece> = []) {
    for (const p of pieces) this.add(p);
  }

  add(p: JoinPiece): void {
    if (!aligned(p)) return;
    const k = key(cellOf(p.x), cellOf(p.z), p.y);
    let s = this.cells.get(k);
    if (!s) this.cells.set(k, (s = new Set()));
    s.add(p.family);
  }

  has(family: string, cx: number, cz: number, y: number): boolean {
    return this.cells.get(key(cx, cz, y))?.has(family) ?? false;
  }

  mask(p: JoinPiece): number {
    if (!aligned(p)) return 0;
    const cx = cellOf(p.x);
    const cz = cellOf(p.z);
    let m = 0;
    if (this.has(p.family, cx + 1, cz, p.y)) m |= JOIN_E;
    if (this.has(p.family, cx, cz + 1, p.y)) m |= JOIN_N;
    if (this.has(p.family, cx - 1, cz, p.y)) m |= JOIN_W;
    if (this.has(p.family, cx, cz - 1, p.y)) m |= JOIN_S;
    return m;
  }

  /** The piece's shape and visual yaw (the stored yaw for a single piece). */
  resolve(p: JoinPiece): { shape: JoinShape; yaw: number } {
    const j = joinShape(this.mask(p));
    return { shape: j.shape, yaw: j.yaw ?? p.yaw };
  }
}
