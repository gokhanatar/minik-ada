/**
 * Pose math: quaternion (x, y, z, w) and affine transform (3x4, row-major: [r00 r01 r02 tx, ...]).
 * Euler notation per docs/36 §3.1: [twist (Y), forward tilt (X), side tilt (Z)] in degrees;
 * matrix R = Ry * Rx * Rz (Z first, then X, Y last).
 */

export type V3 = [number, number, number];
export type RV3 = readonly [number, number, number];
export type Quat = [number, number, number, number];

const D2R = Math.PI / 180;

export const vec = {
  add: (a: RV3, b: RV3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: RV3, b: RV3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a: RV3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a: RV3, b: RV3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: RV3, b: RV3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a: RV3): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
  dist: (a: RV3, b: RV3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  norm(a: RV3): V3 {
    const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
    return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
  },
  lerp: (a: RV3, b: RV3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  madd: (a: RV3, b: RV3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
};

export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export function smoothstep(e0: number, e1: number, x: number): number {
  if (e1 === e0) return x < e0 ? 0 : 1;
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}
/** Signed power: sign(x) * |x|^e. */
export const spow = (x: number, e: number): number => (x < 0 ? -Math.pow(-x, e) : Math.pow(x, e));

// ---------------------------------------------------------------- quaternion

export const QID: Readonly<Quat> = [0, 0, 0, 1];

export function quatAxis(ax: RV3, deg: number): Quat {
  const h = (deg * D2R) / 2;
  const s = Math.sin(h);
  return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(h)];
}

export function quatMul(a: Readonly<Quat>, b: Readonly<Quat>): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

/** [y, x, z] degrees -> quaternion; R = Ry * Rx * Rz. */
export function quatEuler(e: RV3): Quat {
  return quatMul(quatMul(quatAxis([0, 1, 0], e[0]), quatAxis([1, 0, 0], e[1])), quatAxis([0, 0, 1], e[2]));
}

export function quatNorm(q: Readonly<Quat>): Quat {
  const l = Math.hypot(q[0], q[1], q[2], q[3]);
  return l > 0 ? [q[0] / l, q[1] / l, q[2] / l, q[3] / l] : [0, 0, 0, 1];
}

export function quatSlerp(a: Readonly<Quat>, b: Readonly<Quat>, t: number): Quat {
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (cos < 0) {
    cos = -cos;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  let k0: number, k1: number;
  if (cos > 0.9995) {
    k0 = 1 - t;
    k1 = t;
  } else {
    const th = Math.acos(cos);
    const s = Math.sin(th);
    k0 = Math.sin((1 - t) * th) / s;
    k1 = Math.sin(t * th) / s;
  }
  return quatNorm([a[0] * k0 + bx * k1, a[1] * k0 + by * k1, a[2] * k0 + bz * k1, a[3] * k0 + bw * k1]);
}

export function quatRotate(q: Readonly<Quat>, v: RV3): V3 {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
}

// ---------------------------------------------------------------- afin (3x4)

export type Aff = Float64Array;

export function affIdentity(out: Aff = new Float64Array(12)): Aff {
  out.fill(0);
  out[0] = 1;
  out[5] = 1;
  out[10] = 1;
  return out;
}

/** T(t) * R(q) * S(s). */
export function affCompose(q: Readonly<Quat>, t: RV3, s: RV3 = [1, 1, 1], out: Aff = new Float64Array(12)): Aff {
  const [x, y, z, w] = q;
  const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
  out[0] = (1 - 2 * (yy + zz)) * s[0];
  out[1] = 2 * (xy - wz) * s[1];
  out[2] = 2 * (xz + wy) * s[2];
  out[3] = t[0];
  out[4] = 2 * (xy + wz) * s[0];
  out[5] = (1 - 2 * (xx + zz)) * s[1];
  out[6] = 2 * (yz - wx) * s[2];
  out[7] = t[1];
  out[8] = 2 * (xz - wy) * s[0];
  out[9] = 2 * (yz + wx) * s[1];
  out[10] = (1 - 2 * (xx + yy)) * s[2];
  out[11] = t[2];
  return out;
}

/** out = a * b (b is applied first). */
export function affMul(a: Aff, b: Aff, out: Aff = new Float64Array(12)): Aff {
  const r = new Float64Array(12);
  for (let i = 0; i < 3; i++) {
    const a0 = a[i * 4]!, a1 = a[i * 4 + 1]!, a2 = a[i * 4 + 2]!, a3 = a[i * 4 + 3]!;
    r[i * 4] = a0 * b[0]! + a1 * b[4]! + a2 * b[8]!;
    r[i * 4 + 1] = a0 * b[1]! + a1 * b[5]! + a2 * b[9]!;
    r[i * 4 + 2] = a0 * b[2]! + a1 * b[6]! + a2 * b[10]!;
    r[i * 4 + 3] = a0 * b[3]! + a1 * b[7]! + a2 * b[11]! + a3;
  }
  out.set(r);
  return out;
}

export function affPoint(m: Aff, p: RV3): V3 {
  return [
    m[0]! * p[0] + m[1]! * p[1] + m[2]! * p[2] + m[3]!,
    m[4]! * p[0] + m[5]! * p[1] + m[6]! * p[2] + m[7]!,
    m[8]! * p[0] + m[9]! * p[1] + m[10]! * p[2] + m[11]!,
  ];
}

export function affVector(m: Aff, v: RV3): V3 {
  return [m[0]! * v[0] + m[1]! * v[1] + m[2]! * v[2], m[4]! * v[0] + m[5]! * v[1] + m[6]! * v[2], m[8]! * v[0] + m[9]! * v[1] + m[10]! * v[2]];
}

/** Inverse of a rigid (unscaled) affine transform. */
export function affInvertRigid(m: Aff, out: Aff = new Float64Array(12)): Aff {
  const r00 = m[0]!, r01 = m[1]!, r02 = m[2]!, r10 = m[4]!, r11 = m[5]!, r12 = m[6]!, r20 = m[8]!, r21 = m[9]!, r22 = m[10]!;
  const tx = m[3]!, ty = m[7]!, tz = m[11]!;
  out[0] = r00;
  out[1] = r10;
  out[2] = r20;
  out[4] = r01;
  out[5] = r11;
  out[6] = r21;
  out[8] = r02;
  out[9] = r12;
  out[10] = r22;
  out[3] = -(r00 * tx + r10 * ty + r20 * tz);
  out[7] = -(r01 * tx + r11 * ty + r21 * tz);
  out[11] = -(r02 * tx + r12 * ty + r22 * tz);
  return out;
}

/** General 3x4 affine inverse (for a scaled root). */
export function affInvert(m: Aff, out: Aff = new Float64Array(12)): Aff {
  const a = m[0]!, b = m[1]!, c = m[2]!, d = m[4]!, e = m[5]!, f = m[6]!, g = m[8]!, h = m[9]!, i = m[10]!;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  const inv = det !== 0 ? 1 / det : 0;
  const r = new Float64Array(12);
  r[0] = A * inv;
  r[1] = -(b * i - c * h) * inv;
  r[2] = (b * f - c * e) * inv;
  r[4] = B * inv;
  r[5] = (a * i - c * g) * inv;
  r[6] = -(a * f - c * d) * inv;
  r[8] = C * inv;
  r[9] = -(a * h - b * g) * inv;
  r[10] = (a * e - b * d) * inv;
  const tx = m[3]!, ty = m[7]!, tz = m[11]!;
  r[3] = -(r[0]! * tx + r[1]! * ty + r[2]! * tz);
  r[7] = -(r[4]! * tx + r[5]! * ty + r[6]! * tz);
  r[11] = -(r[8]! * tx + r[9]! * ty + r[10]! * tz);
  out.set(r);
  return out;
}

// ---------------------------------------------------------------- deterministic hash

/** FNV-1a (32-bit) over a byte array. */
export function fnv1a(bytes: Uint8Array, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i]!;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function hashTyped(arrays: ReadonlyArray<ArrayBufferView>): string {
  let h = 0x811c9dc5;
  for (const a of arrays) h = fnv1a(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), h);
  return h.toString(16).padStart(8, "0");
}
