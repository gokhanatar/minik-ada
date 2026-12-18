/**
 * Photo post-processing (docs/31 §3.6, §3.7): color curve filters, vignette, cheap tilt-shift.
 * Pure: the same formulas are used in the preview shader (post-process.ts) and in the output's CPU
 * path (preview = output). Tilt-shift is a screen-space, vertical-position-dependent, two-pass
 * separable blur; no depth buffer is used (no real DoF).
 */

export type FilterId = "photo.filter.none_01" | "photo.filter.warm_01" | "photo.filter.cool_01" | "photo.filter.pastel_01" | "photo.filter.night_glow_01";

export interface FilterDef {
  id: FilterId;
  /** Saturation multiplier (1 = unchanged). */
  sat: number;
  /** Temperature: + orange, - blue (channel shift, on a 0..1 scale). */
  temp: number;
  /** Contrast multiplier (0.5 pivot). */
  contrast: number;
  /** Black point lift (pastel/faded look). */
  lift: number;
  /** Default vignette (0..100). */
  vignette: number;
}

/** 1.0 filters: 4 starters + Observatory (docs/31 §3.6). */
export const PHOTO_FILTERS: readonly FilterDef[] = [
  { id: "photo.filter.none_01", sat: 1, temp: 0, contrast: 1, lift: 0, vignette: 20 },
  { id: "photo.filter.warm_01", sat: 1.08, temp: 0.06, contrast: 1.03, lift: 0.01, vignette: 20 },
  { id: "photo.filter.cool_01", sat: 0.98, temp: -0.06, contrast: 1.02, lift: 0.01, vignette: 20 },
  { id: "photo.filter.pastel_01", sat: 0.7, temp: 0.01, contrast: 0.88, lift: 0.08, vignette: 10 },
  { id: "photo.filter.night_glow_01", sat: 1.12, temp: -0.03, contrast: 1.18, lift: 0, vignette: 35 },
];

export function filterDef(id: string): FilterDef {
  return PHOTO_FILTERS.find((f) => f.id === id) ?? PHOTO_FILTERS[0]!;
}

/**
 * Color matrix (3x4, row-major): `out = M * rgb + o`. Strength 0..100 (steps of 10) blends linearly
 * with the original frame (docs/31 §3.6 rule).
 */
export function filterMatrix(def: FilterDef, strength = 100): Float32Array {
  const k = Math.min(100, Math.max(0, Math.round(strength / 10) * 10)) / 100;
  const sat = 1 + (def.sat - 1) * k;
  const con = 1 + (def.contrast - 1) * k;
  const temp = def.temp * k;
  const lift = def.lift * k;
  // Saturation: blend around Rec.709 luminance.
  const lr = 0.2126;
  const lg = 0.7152;
  const lb = 0.0722;
  const s = [
    lr * (1 - sat) + sat, lg * (1 - sat), lb * (1 - sat),
    lr * (1 - sat), lg * (1 - sat) + sat, lb * (1 - sat),
    lr * (1 - sat), lg * (1 - sat), lb * (1 - sat) + sat,
  ];
  // Contrast and lift: x' = (x - 0.5) * con + 0.5, then lift + x' * (1 - lift).
  const scale = con * (1 - lift);
  const off = (0.5 - 0.5 * con) * (1 - lift) + lift;
  const m = new Float32Array(12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) m[r * 4 + c] = s[r * 3 + c]! * scale;
    m[r * 4 + 3] = off;
  }
  m[3]! += temp;
  m[11]! -= temp;
  m[7]! += temp * 0.25;
  return m;
}

export interface TiltShift {
  on: boolean;
  /** Focus band center, 10%..90% of the framing height. */
  center: number;
  /** Band width 15%..60%. */
  width: number;
  /** 0..100; 50 = a radius of 1.2% of the short edge. */
  strength: number;
}

export const TILT_DEFAULT: TiltShift = { on: false, center: 55, width: 30, strength: 50 };

export function clampTilt(t: TiltShift): TiltShift {
  return {
    on: t.on,
    center: Math.min(90, Math.max(10, Math.round(t.center))),
    width: Math.min(60, Math.max(15, Math.round(t.width))),
    strength: Math.min(100, Math.max(0, Math.round(t.strength))),
  };
}

/** Max blur radius (pixels): proportional to output resolution; stays within the `pad` padding. */
export function tiltMaxRadius(t: TiltShift, w: number, h: number, pad = 32): number {
  if (!t.on) return 0;
  return Math.min(pad, (t.strength / 50) * 0.012 * Math.min(w, h));
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Blur weight of a row (0..1 vertical position, top = 0): 0 inside the band, rising to 1 away from the band edge. */
export function tiltWeight(t: TiltShift, v: number): number {
  if (!t.on) return 0;
  const half = t.width / 200;
  const d = Math.abs(v - t.center / 100) - half;
  return smoothstep(0, Math.max(0.05, half), d);
}

/** Vignette multiplier: at most 60% darkening at the edge (strength 100). Full-frame coordinates (u,v 0..1). */
export function vignetteFactor(strength: number, u: number, v: number, aspect: number): number {
  const s = Math.min(100, Math.max(0, strength)) / 100;
  const dx = (u - 0.5) * Math.max(1, aspect);
  const dy = (v - 0.5) * Math.max(1, 1 / aspect);
  const r = Math.hypot(dx, dy) / Math.hypot(0.5 * Math.max(1, aspect), 0.5 * Math.max(1, 1 / aspect));
  return 1 - 0.6 * s * smoothstep(0.45, 1.0, r);
}

export interface PostSettings {
  filter: FilterDef;
  filterStrength: number;
  vignette: number;
  tilt: TiltShift;
  /** Reduced effects setting: tilt-shift is off (vignette and color stay). */
  reducedEffects: boolean;
}

/** Variable-radius box blur for a single row/column (prefix sums; O(n)). */
function blurLine(src: Float32Array, dst: Float32Array, n: number, radiusAt: (i: number) => number, prefix: Float32Array): void {
  prefix[0] = 0;
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i]! + src[i]!;
  for (let i = 0; i < n; i++) {
    const r = Math.round(radiusAt(i));
    if (r <= 0) {
      dst[i] = src[i]!;
      continue;
    }
    const a = Math.max(0, i - r);
    const b = Math.min(n - 1, i + r);
    dst[i] = (prefix[b + 1]! - prefix[a]!) / (b - a + 1);
  }
}

/**
 * Tilt-shift (in place, RGBA8): horizontal pass first, then vertical; the radius depends on the row's
 * vertical position. `fullH`/`offsetY` are full-frame coordinates for tiled rendering (so there are no seams).
 */
export function applyTiltShift(px: Uint8ClampedArray, w: number, h: number, t: TiltShift, fullH = h, offsetY = 0, fullW = w): void {
  const rMax = tiltMaxRadius(t, fullW, fullH);
  if (rMax < 0.5) return;
  const rowR = new Float32Array(h);
  for (let y = 0; y < h; y++) rowR[y] = rMax * tiltWeight(t, (y + offsetY + 0.5) / fullH);
  const n = Math.max(w, h);
  const line = new Float32Array(n);
  const out = new Float32Array(n);
  const prefix = new Float32Array(n + 1);
  for (let ch = 0; ch < 3; ch++) {
    for (let y = 0; y < h; y++) {
      const r = rowR[y]!;
      if (r < 0.5) continue;
      for (let x = 0; x < w; x++) line[x] = px[(y * w + x) * 4 + ch]!;
      blurLine(line, out, w, () => r, prefix);
      for (let x = 0; x < w; x++) px[(y * w + x) * 4 + ch] = out[x]!;
    }
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) line[y] = px[(y * w + x) * 4 + ch]!;
      blurLine(line, out, h, (y) => rowR[y]!, prefix);
      for (let y = 0; y < h; y++) px[(y * w + x) * 4 + ch] = out[y]!;
    }
  }
}

/** Color matrix + vignette (in place). */
export function applyColorAndVignette(px: Uint8ClampedArray, w: number, h: number, m: Float32Array, vignette: number, fullW = w, fullH = h, offsetX = 0, offsetY = 0): void {
  const aspect = fullW / fullH;
  const identity = m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 0 && m[4] === 0 && m[5] === 1 && m[6] === 0 && m[7] === 0 && m[8] === 0 && m[9] === 0 && m[10] === 1 && m[11] === 0;
  for (let y = 0; y < h; y++) {
    const v = (y + offsetY + 0.5) / fullH;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const vf = vignette > 0 ? vignetteFactor(vignette, (x + offsetX + 0.5) / fullW, v, aspect) : 1;
      if (identity && vf === 1) continue;
      const r = px[i]! / 255;
      const g = px[i + 1]! / 255;
      const b = px[i + 2]! / 255;
      px[i] = (m[0]! * r + m[1]! * g + m[2]! * b + m[3]!) * vf * 255;
      px[i + 1] = (m[4]! * r + m[5]! * g + m[6]! * b + m[7]!) * vf * 255;
      px[i + 2] = (m[8]! * r + m[9]! * g + m[10]! * b + m[11]!) * vf * 255;
    }
  }
}

/** Output pipeline: tilt-shift -> color -> vignette (same order as the shader). */
export function applyPost(px: Uint8ClampedArray, w: number, h: number, s: PostSettings): void {
  if (!s.reducedEffects) applyTiltShift(px, w, h, s.tilt);
  applyColorAndVignette(px, w, h, filterMatrix(s.filter, s.filterStrength), s.vignette);
}
