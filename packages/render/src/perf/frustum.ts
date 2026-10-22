/**
 * Görüş alanı ayıklama (saf). Babylon dönüşüm matrisi (satır vektör düzeni, 16 sayı) yan
 * düzlemlere çevrilir; chunk kutusu (AABB) düzlemlere karşı sınanır. Yakın/uzak düzlem
 * kullanılmaz: kamera arkasındaki kutuyu yan düzlemler zaten eler, uzak sınırı kamera maxZ'dir.
 * Kare başına tahsis yok: düzlemler çağıranın tamponuna yazılır.
 */

/** 4 yan düzlem x [a, b, c, d] (normalleştirilmiş; içeri bakan normal). */
export const PLANE_FLOATS = 16;

export function makePlanes(): Float64Array {
  return new Float64Array(PLANE_FLOATS);
}

/** `m`: Babylon `getTransformationMatrix().m` (görünüm x izdüşüm). */
export function extractPlanes(m: ArrayLike<number>, out: Float64Array): Float64Array {
  const set = (i: number, a: number, b: number, c: number, d: number) => {
    const l = Math.hypot(a, b, c) || 1;
    out[i * 4] = a / l;
    out[i * 4 + 1] = b / l;
    out[i * 4 + 2] = c / l;
    out[i * 4 + 3] = d / l;
  };
  // sol, sağ, alt, üst
  set(0, m[3]! + m[0]!, m[7]! + m[4]!, m[11]! + m[8]!, m[15]! + m[12]!);
  set(1, m[3]! - m[0]!, m[7]! - m[4]!, m[11]! - m[8]!, m[15]! - m[12]!);
  set(2, m[3]! + m[1]!, m[7]! + m[5]!, m[11]! + m[9]!, m[15]! + m[13]!);
  set(3, m[3]! - m[1]!, m[7]! - m[5]!, m[11]! - m[9]!, m[15]! - m[13]!);
  return out;
}

/** Kutu en az kısmen görünür mü? `margin` (m): kutuyu her yönde genişletir. */
export function aabbVisible(p: Float64Array, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, margin = 0): boolean {
  for (let i = 0; i < 4; i++) {
    const a = p[i * 4]!;
    const b = p[i * 4 + 1]!;
    const c = p[i * 4 + 2]!;
    const d = p[i * 4 + 3]!;
    // En olumlu köşe (normal yönünde en ileri).
    const x = a >= 0 ? maxX : minX;
    const y = b >= 0 ? maxY : minY;
    const z = c >= 0 ? maxZ : minZ;
    if (a * x + b * y + c * z + d < -margin) return false;
  }
  return true;
}
