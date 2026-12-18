// Q2 silhouette IoU + Q3 distinguishability matrix (docs/35 §3.13).
// Silhouette: single-color fill binary mask (excluding the button background), centers of mass aligned, 32 x 32.
// Q3 similarity = 0.6 x tone-layered silhouette IoU + 0.4 x (1 - orientation histogram distance).
import { rgbToLab, simulate, toLinear, type Vision } from "../grammar/color.ts";
import type { Recipe } from "../recipe.ts";
import { rasterIcon } from "./raster.ts";

export const Q2_MAX_IOU = 0.7;
export const Q3_MAX = 0.62;
export const Q3_MAX_COOCCUR = 0.5;
/** Tone layer thresholds (CIELAB L*): dark < 68 <= medium < 86 <= light */
export const TONE_BANDS = [68, 86] as const;
const N = 32;
const BINS = 8;
const CELLS = 2;

export interface Signature {
  id: string;
  sil: Uint8Array;
  silM: Uint8Array;
  tone: Uint8Array;
  toneM: Uint8Array;
  hog: number[];
  hogM: number[];
}

function mirror(a: Uint8Array): Uint8Array {
  const o = new Uint8Array(a.length);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = a[y * N + (N - 1 - x)] ?? 0;
  return o;
}

function mirrorF(a: Float32Array): Float32Array {
  const o = new Float32Array(a.length);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] = a[y * N + (N - 1 - x)] ?? 0;
  return o;
}

function hog(lum: Float32Array): number[] {
  const h = new Array<number>(BINS * CELLS * CELLS).fill(0);
  const L = (x: number, y: number): number => lum[Math.max(0, Math.min(N - 1, y)) * N + Math.max(0, Math.min(N - 1, x))] ?? 0;
  const cs = N / CELLS;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const gx = L(x + 1, y - 1) + 2 * L(x + 1, y) + L(x + 1, y + 1) - L(x - 1, y - 1) - 2 * L(x - 1, y) - L(x - 1, y + 1);
      const gy = L(x - 1, y + 1) + 2 * L(x, y + 1) + L(x + 1, y + 1) - L(x - 1, y - 1) - 2 * L(x, y - 1) - L(x + 1, y - 1);
      const m = Math.hypot(gx, gy);
      if (m < 1e-4) continue;
      let th = Math.atan2(gy, gx);
      if (th < 0) th += Math.PI;
      const b = Math.min(BINS - 1, Math.floor((th / Math.PI) * BINS));
      const cell = Math.floor(y / cs) * CELLS + Math.floor(x / cs);
      const k = cell * BINS + b;
      h[k] = (h[k] ?? 0) + m;
    }
  }
  const s = h.reduce((p, c) => p + c, 0) || 1;
  return h.map((v) => v / s);
}

export function signature(r: Recipe, vision: Vision = "normal"): Signature {
  const ras = rasterIcon(r, N, { vision, noPlate: true });
  const a = new Float32Array(N * N);
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const v = (ras.px[(y * N + x) * 4 + 3] ?? 0) / 255;
      a[y * N + x] = v;
      sx += v * (x + 0.5);
      sy += v * (y + 0.5);
      sw += v;
    }
  }
  const dx = sw ? Math.round(N / 2 - sx / sw) : 0;
  const dy = sw ? Math.round(N / 2 - sy / sw) : 0;
  const sil = new Uint8Array(N * N);
  const tone = new Uint8Array(N * N);
  const lum = new Float32Array(N * N);
  const gray = toLinear(128);
  lum.fill(gray);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const tx = x + dx;
      const ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
      const i = (y * N + x) * 4;
      const al = a[y * N + x] ?? 0;
      const c = simulate([ras.px[i] ?? 0, ras.px[i + 1] ?? 0, ras.px[i + 2] ?? 0], vision === "gray" ? "gray" : "normal");
      const L = 0.2126 * toLinear(c[0]) + 0.7152 * toLinear(c[1]) + 0.0722 * toLinear(c[2]);
      lum[ty * N + tx] = L * al + gray * (1 - al);
      if (al >= 0.5) {
        sil[ty * N + tx] = 1;
        const ls = rgbToLab(c)[0];
        tone[ty * N + tx] = ls < (TONE_BANDS[0] as number) ? 3 : ls < (TONE_BANDS[1] as number) ? 2 : 1;
      }
    }
  }
  return { id: r.id, sil, silM: mirror(sil), tone, toneM: mirror(tone), hog: hog(lum), hogM: hog(mirrorF(lum)) };
}

function iou(a: Uint8Array, b: Uint8Array): number {
  let i = 0;
  let u = 0;
  for (let k = 0; k < a.length; k++) {
    const x = a[k] ?? 0;
    const y = b[k] ?? 0;
    if (x && y) i++;
    if (x || y) u++;
  }
  return u ? i / u : 0;
}

/** Tone-layered IoU: the area where two icons are in the same tone layer at the same pixel / union. */
function toneIou(a: Uint8Array, b: Uint8Array): number {
  let i = 0;
  let u = 0;
  for (let k = 0; k < a.length; k++) {
    const x = a[k] ?? 0;
    const y = b[k] ?? 0;
    if (x && x === y) i++;
    if (x || y) u++;
  }
  return u ? i / u : 0;
}

function histDist(a: readonly number[], b: readonly number[]): number {
  let d = 0;
  for (let k = 0; k < a.length; k++) d += Math.abs((a[k] ?? 0) - (b[k] ?? 0));
  return d / 2;
}

export interface PairScore {
  a: string;
  b: string;
  /** Q2: plain silhouette IoU */
  iou: number;
  /** Q3 similarity */
  sim: number;
  mirrored: boolean;
}

function score(a: Signature, sil: Uint8Array, tone: Uint8Array, h: number[]): { iou: number; sim: number } {
  return { iou: iou(a.sil, sil), sim: 0.6 * toneIou(a.tone, tone) + 0.4 * (1 - histDist(a.hog, h)) };
}

/** The mirrored version is measured too (except mirror pairs); the worst value is taken. */
export function compare(a: Signature, b: Signature, allowMirror: boolean): PairScore {
  const s0 = score(a, b.sil, b.tone, b.hog);
  if (!allowMirror) return { a: a.id, b: b.id, iou: s0.iou, sim: s0.sim, mirrored: false };
  const s1 = score(a, b.silM, b.toneM, b.hogM);
  return { a: a.id, b: b.id, iou: Math.max(s0.iou, s1.iou), sim: Math.max(s0.sim, s1.sim), mirrored: s1.sim > s0.sim };
}

export function isMirrorPair(a: Recipe, b: Recipe): boolean {
  return a.mirrorOf === b.id || b.mirrorOf === a.id;
}

export function coOccur(a: Recipe, b: Recipe): boolean {
  return a.coOccurs.includes(b.id) || b.coOccurs.includes(a.id);
}

export interface Matrix {
  vision: Vision;
  pairs: PairScore[];
}

export function matrix(icons: readonly Recipe[], vision: Vision = "normal"): Matrix {
  const sigs = icons.map((r) => signature(r, vision));
  const pairs: PairScore[] = [];
  for (let i = 0; i < icons.length; i++) {
    for (let j = i + 1; j < icons.length; j++) {
      const ri = icons[i] as Recipe;
      const rj = icons[j] as Recipe;
      pairs.push(compare(sigs[i] as Signature, sigs[j] as Signature, !isMirrorPair(ri, rj)));
    }
  }
  return { vision, pairs };
}

