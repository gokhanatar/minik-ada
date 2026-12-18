export type Vec2 = readonly [number, number];
export type Vec3 = readonly [number, number, number];
/** Row-major 4x4 matrix (16 elements). */
export type Mat4 = readonly number[];

export const DEG = Math.PI / 180;

export const v3 = {
  add: (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s],
  mul3: (a: Vec3, b: Vec3): Vec3 => [a[0] * b[0], a[1] * b[1], a[2] * b[2]],
  dot: (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a: Vec3): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
  normalize(a: Vec3): Vec3 {
    const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
    return l > 0 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
  },
  lerp: (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};

export const v2 = {
  add: (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]],
  sub: (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]],
  scale: (a: Vec2, s: number): Vec2 => [a[0] * s, a[1] * s],
  dot: (a: Vec2, b: Vec2): number => a[0] * b[0] + a[1] * b[1],
  cross: (a: Vec2, b: Vec2): number => a[0] * b[1] - a[1] * b[0],
  len: (a: Vec2): number => Math.hypot(a[0], a[1]),
  normalize(a: Vec2): Vec2 {
    const l = Math.hypot(a[0], a[1]);
    return l > 0 ? [a[0] / l, a[1] / l] : [1, 0];
  },
  /** Right side of the path: the outward normal in a CCW polygon and in a lathe profile. */
  right: (t: Vec2): Vec2 => [t[1], -t[0]],
  rotate(a: Vec2, rad: number): Vec2 {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return [a[0] * c - a[1] * s, a[0] * s + a[1] * c];
  },
};

export const mat4 = {
  identity: (): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  translation: (t: Vec3): Mat4 => [1, 0, 0, t[0], 0, 1, 0, t[1], 0, 0, 1, t[2], 0, 0, 0, 1],
  scaling: (s: Vec3): Mat4 => [s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, 0, 0, 0, 1],
  rotX(deg: number): Mat4 {
    const c = Math.cos(deg * DEG);
    const s = Math.sin(deg * DEG);
    return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1];
  },
  rotY(deg: number): Mat4 {
    const c = Math.cos(deg * DEG);
    const s = Math.sin(deg * DEG);
    return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1];
  },
  rotZ(deg: number): Mat4 {
    const c = Math.cos(deg * DEG);
    const s = Math.sin(deg * DEG);
    return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  },
  mul(a: Mat4, b: Mat4): Mat4 {
    const o: number[] = new Array<number>(16).fill(0);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += (a[r * 4 + k] ?? 0) * (b[k * 4 + c] ?? 0);
        o[r * 4 + c] = s;
      }
    }
    return o;
  },
  /** Euler degrees; applied in the order Z, X, then Y (yaw last). */
  euler(rot: Vec3): Mat4 {
    return mat4.mul(mat4.rotY(rot[1]), mat4.mul(mat4.rotX(rot[0]), mat4.rotZ(rot[2])));
  },
  point(m: Mat4, p: Vec3): Vec3 {
    const g = (i: number) => m[i] ?? 0;
    return [
      g(0) * p[0] + g(1) * p[1] + g(2) * p[2] + g(3),
      g(4) * p[0] + g(5) * p[1] + g(6) * p[2] + g(7),
      g(8) * p[0] + g(9) * p[1] + g(10) * p[2] + g(11),
    ];
  },
  det3(m: Mat4): number {
    const g = (i: number) => m[i] ?? 0;
    return g(0) * (g(5) * g(10) - g(6) * g(9)) - g(1) * (g(4) * g(10) - g(6) * g(8)) + g(2) * (g(4) * g(9) - g(5) * g(8));
  },
  /** Inverse transpose of the upper 3x3 for transforming normals (9 elements, row-major). */
  normalMatrix(m: Mat4): number[] {
    const g = (i: number) => m[i] ?? 0;
    const a = g(0), b = g(1), c = g(2), d = g(4), e = g(5), f = g(6), h = g(8), i = g(9), k = g(10);
    const A = e * k - f * i;
    const B = -(d * k - f * h);
    const C = d * i - e * h;
    const D = -(b * k - c * i);
    const E = a * k - c * h;
    const F = -(a * i - b * h);
    const G = b * f - c * e;
    const H = -(a * f - c * d);
    const I = a * e - b * d;
    const det = a * A + b * B + c * C;
    const inv = det !== 0 ? 1 / det : 0;
    // transpose of the inverse = cofactor matrix / det
    return [A * inv, B * inv, C * inv, D * inv, E * inv, F * inv, G * inv, H * inv, I * inv];
  },
};

/** Seeded, deterministic random number generator [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 32 bit. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function hashBytes(bytes: Uint8Array, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i] ?? 0;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

/** Seeded, continuous 3D value noise [-1, 1]. */
export function valueNoise3(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(xf), v = s(yf), w = s(zf);
  const h = (i: number, j: number, k: number) => {
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177) ^ Math.imul(seed, 2246822519);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (((n ^ (n >>> 16)) >>> 0) / 4294967295) * 2 - 1;
  };
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
}
