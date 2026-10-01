import { CELL_U, PARCEL_CELLS, PARCEL_U } from "@minik/schema";

/**
 * Core tamsayı uzayı -> render metre uzayı (docs/15 §3.2.1). Sol el, +X doğu, +Y yukarı,
 * +Z kuzey; yaw yukarıdan bakışta saat yönü pozitif (core `rotY` ve Babylon sol el
 * `RotationY` aynı formüldür: x' = x cos + z sin, z' = z cos - x sin).
 * Ada görünümü parseli px'i [px*8, px*8+8) m'ye koyar; burada da parsel = chunk.
 */

export const M_PER_U = 1 / CELL_U;
export const CHUNK_M = PARCEL_CELLS;
const DEG = Math.PI / 180;

/** Parsel koordinatı (-64..63 aralığı yeter; 2.0 alanı -12..11) -> tamsayı chunk anahtarı. */
export const chunkKey = (px: number, pz: number): number => (px + 64) * 128 + (pz + 64);
export const chunkCoords = (key: number): [number, number] => [Math.floor(key / 128) - 64, (key % 128) - 64];

/** Nesnenin chunk'ı pivotuna göre belirlenir (core: hücre = floor(U/16), parsel = floor(hücre/8)). */
export function chunkOfU(xU: number, zU: number): number {
  return chunkKey(Math.floor(xU / PARCEL_U), Math.floor(zU / PARCEL_U));
}

/** Chunk merkezi (m), y = 0. */
export function chunkCenter(key: number): [number, number] {
  const [px, pz] = chunkCoords(key);
  return [(px + 0.5) * CHUNK_M, (pz + 0.5) * CHUNK_M];
}

/** Nesne dönüşümü (metre + önceden hesaplanmış trig); merge ve tekil mesh aynısını kullanır. */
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

/** Yerel nokta (m) -> dünya (m): ölçek -> yaw -> öteleme (docs/15 §3.2.4). */
export function applyXform(m: ObjectXform, lx: number, ly: number, lz: number): [number, number, number] {
  const x = lx * m.sx;
  const z = lz * m.sz;
  return [m.x + x * m.cos + z * m.sin, m.y + ly * m.sy, m.z + z * m.cos - x * m.sin];
}

/** Ada nesne kaydı [uid, ref, x, y, z, yaw, tilt, sx, sy, sz, ...] -> dönüşüm. */
export function tupleTransform(t: readonly number[]): TransformU {
  return { pos: [t[2]!, t[3]!, t[4]!], yaw: t[5]!, scale: [t[7]!, t[8]!, t[9]!] };
}
