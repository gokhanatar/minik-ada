import { CELL_U, PARCEL_CELLS, PARCEL_U } from "@minik/schema";

/**
 * Core integer space -> render meter space (docs/15 §3.2.1). Left-handed, +X east, +Y up,
 * +Z north; yaw is positive clockwise seen from above (core `rotY` and Babylon's left-handed
 * `RotationY` are the same formula: x' = x cos + z sin, z' = z cos - x sin).
 * The island view puts parcel px at [px*8, px*8+8) m; here too, parcel = chunk.
 */

export const M_PER_U = 1 / CELL_U;
export const CHUNK_M = PARCEL_CELLS;
const DEG = Math.PI / 180;

/** Parcel coordinate (the -64..63 range is enough; the 2.0 area is -12..11) -> integer chunk key. */
export const chunkKey = (px: number, pz: number): number => (px + 64) * 128 + (pz + 64);
export const chunkCoords = (key: number): [number, number] => [Math.floor(key / 128) - 64, (key % 128) - 64];

/** An object's chunk is determined by its pivot (core: cell = floor(U/16), parcel = floor(cell/8)). */
export function chunkOfU(xU: number, zU: number): number {
  return chunkKey(Math.floor(xU / PARCEL_U), Math.floor(zU / PARCEL_U));
}

/** Chunk center (m), y = 0. */
export function chunkCenter(key: number): [number, number] {
  const [px, pz] = chunkCoords(key);
  return [(px + 0.5) * CHUNK_M, (pz + 0.5) * CHUNK_M];
}

/** Object transform (meters + precomputed trig); merge and single meshes use the same one. */
export interface ObjectXform {
  x: number;
  y: number;
  z: number;
  cos: number;
  sin: number;
  sx: number;
  sy: number;
  sz: number;
  yawRad: number;
}

export interface TransformU {
  pos: readonly [number, number, number];
  yaw: number;
  scale: readonly [number, number, number];
}

export function xformOf(t: TransformU): ObjectXform {
  const yawRad = t.yaw * DEG;
  return {
    x: t.pos[0] * M_PER_U,
    y: t.pos[1] * M_PER_U,
    z: t.pos[2] * M_PER_U,
    cos: Math.cos(yawRad),
    sin: Math.sin(yawRad),
    sx: t.scale[0] / 4,
    sy: t.scale[1] / 4,
    sz: t.scale[2] / 4,
    yawRad,
  };
}

/** Local point (m) -> world (m): scale -> yaw -> translation (docs/15 §3.2.4). */
export function applyXform(m: ObjectXform, lx: number, ly: number, lz: number): [number, number, number] {
  const x = lx * m.sx;
  const z = lz * m.sz;
  return [m.x + x * m.cos + z * m.sin, m.y + ly * m.sy, m.z + z * m.cos - x * m.sin];
}

/** Island object record [uid, ref, x, y, z, yaw, tilt, sx, sy, sz, ...] -> transform. */
export function tupleTransform(t: readonly number[]): TransformU {
  return { pos: [t[2]!, t[3]!, t[4]!], yaw: t[5]!, scale: [t[7]!, t[8]!, t[9]!] };
}
