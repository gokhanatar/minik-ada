/**
 * Frustum culling (pure). The Babylon transform matrix (row-vector layout, 16 numbers) is turned into
 * side planes; the chunk box (AABB) is tested against the planes. Near/far planes are not used: the
 * side planes already reject boxes behind the camera, and the far limit is the camera's maxZ.
 * No per-frame allocation: planes are written into the caller's buffer.
 */

/** 4 side planes x [a, b, c, d] (normalized; normals point inward). */
export const PLANE_FLOATS = 16;

export function makePlanes(): Float64Array {
  return new Float64Array(PLANE_FLOATS);
}

/** `m`: Babylon `getTransformationMatrix().m` (view x projection). */
export function extractPlanes(m: ArrayLike<number>, out: Float64Array): Float64Array {
  const set = (i: number, a: number, b: number, c: number, d: number) => {
    const l = Math.hypot(a, b, c) || 1;
    out[i * 4] = a / l;
    out[i * 4 + 1] = b / l;
    out[i * 4 + 2] = c / l;
    out[i * 4 + 3] = d / l;
  };
  // left, right, bottom, top
  set(0, m[3]! + m[0]!, m[7]! + m[4]!, m[11]! + m[8]!, m[15]! + m[12]!);
  set(1, m[3]! - m[0]!, m[7]! - m[4]!, m[11]! - m[8]!, m[15]! - m[12]!);
  set(2, m[3]! + m[1]!, m[7]! + m[5]!, m[11]! + m[9]!, m[15]! + m[13]!);
  set(3, m[3]! - m[1]!, m[7]! - m[5]!, m[11]! - m[9]!, m[15]! - m[13]!);
  return out;
}

/** Whether the box is at least partly visible. `margin` (m): grows the box in every direction. */
export function aabbVisible(p: Float64Array, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, margin = 0): boolean {
  for (let i = 0; i < 4; i++) {
    const a = p[i * 4]!;
    const b = p[i * 4 + 1]!;
    const c = p[i * 4 + 2]!;
    const d = p[i * 4 + 3]!;
    // Most positive corner (farthest along the normal).
    const x = a >= 0 ? maxX : minX;
    const y = b >= 0 ? maxY : minY;
    const z = c >= 0 ? maxZ : minZ;
    if (a * x + b * y + c * z + d < -margin) return false;
  }
  return true;
}
