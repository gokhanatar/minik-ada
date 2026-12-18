// Q4 color blindness (Machado) + Q5 background contrast.
import { contrastRatio, deltaE2000, hexToRgb, luminance, rgbToLab, simulate, type RGB, type Vision } from "../grammar/color.ts";
import { BACKGROUNDS, ramp, resolve, SIGNAL, type BackgroundId } from "../grammar/palette.ts";
import type { Part, Recipe } from "../recipe.ts";
import { rasterIcon } from "./raster.ts";

export const Q4 = { minInternal: 15, minStatePair: 20 };
export const CVD: readonly Vision[] = ["normal", "protan", "deutan", "tritan"];

function mainColor(p: Part): string {
  if (p.paint.style === "clay") return ramp(p.paint.ramp).main;
  return resolve(p.paint.color);
}

export interface AdjPair {
  a: string;
  b: string;
  deltaE: Record<string, number>;
  min: number;
}

export interface ColorBlind {
  id: string;
  /** Pairs of differently colored parts that touch each other (not separated by a gap) */
  pairs: AdjPair[];
  minDeltaE: number;
  pass: boolean;
}

function dE(a: string, b: string, v: Vision): number {
  return deltaE2000(rgbToLab(simulate(hexToRgb(a), v)), rgbToLab(simulate(hexToRgb(b), v)));
}

function partMask(r: Recipe, p: Part): Uint8Array {
  const sub: Recipe = { ...r, parts: [{ ...p, gap: 0, hidden: false }], anim: { kind: r.anim.kind, durMs: r.anim.durMs, parts: [] } };
  const ras = rasterIcon(sub, 48, { mode: "silhouette" });
  const m = new Uint8Array(48 * 48);
  for (let i = 0; i < m.length; i++) m[i] = (ras.px[i * 4 + 3] ?? 0) > 96 ? 1 : 0;
  return m;
}

function dilate(m: Uint8Array, r: number): Uint8Array {
  if (r <= 0) return m;
  const out = new Uint8Array(m.length);
  const R = Math.ceil(r);
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      if (!m[y * 48 + x]) continue;
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          if (dx * dx + dy * dy > r * r + 0.01) continue;
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < 48 && yy < 48) out[yy * 48 + xx] = 1;
        }
      }
    }
  }
  return out;
}

function minus(a: Uint8Array, b: Uint8Array): Uint8Array {
  const o = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) o[i] = a[i] && !b[i] ? 1 : 0;
  return o;
}

function overlaps(a: Uint8Array, b: Uint8Array): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] && b[i]) return true;
  return false;
}

/**
 * Q4 within an icon: since there is no outer outline (docs/35 §3.9), two touching parts must be separated either
 * by a tone difference or by a gap of >= 1.5 units. For pairs touching with no gap, the base tones must have
 * CIEDE2000 >= 15 in normal vision and in all 3 color-blind simulations.
 */
export function colorBlind(r: Recipe): ColorBlind {
  const parts = r.parts.filter((p) => !p.hidden);
  const masks = parts.map((p) => partMask(r, p));
  // The area covered (and cut out) by the upper part is subtracted from the lower one: only visible boundaries are measured.
  const cover = parts.map((p, k) => dilate(masks[k] as Uint8Array, p.gap ?? 0));
  const visible = (i: number, except: number): Uint8Array => {
    let v = masks[i] as Uint8Array;
    for (let k = i + 1; k < parts.length; k++) if (k !== except) v = minus(v, cover[k] as Uint8Array);
    return v;
  };
  const pairs: AdjPair[] = [];
  for (let j = 1; j < parts.length; j++) {
    const pj = parts[j] as Part;
    if ((pj.gap ?? 0) >= 1.5) continue;
    const vj = dilate(visible(j, -1), 1);
    for (let i = 0; i < j; i++) {
      const pi = parts[i] as Part;
      const ci = mainColor(pi);
      const cj = mainColor(pj);
      if (ci === cj) continue;
      if (!overlaps(vj, visible(i, j))) continue;
      const deltaE: Record<string, number> = {};
      for (const v of CVD) deltaE[v] = dE(ci, cj, v);
      pairs.push({ a: pi.id, b: pj.id, deltaE, min: Math.min(...Object.values(deltaE)) });
    }
  }
  const minDeltaE = pairs.length ? Math.min(...pairs.map((p) => p.min)) : Infinity;
  return { id: r.id, pairs, minDeltaE, pass: minDeltaE >= Q4.minInternal };
}

export interface StatePair {
  a: string;
  b: string;
  deltaE: Record<string, number>;
  min: number;
  pass: boolean;
}

/** Status color pairs: palette-level measurement (docs/35 §3.2 signal colors). */
export function statePairs(): StatePair[] {
  const ks = Object.keys(SIGNAL) as (keyof typeof SIGNAL)[];
  const out: StatePair[] = [];
  for (let i = 0; i < ks.length; i++) {
    for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i] as keyof typeof SIGNAL;
      const b = ks[j] as keyof typeof SIGNAL;
      const deltaE: Record<string, number> = {};
      for (const v of [...CVD, "gray" as const]) deltaE[v] = dE(SIGNAL[a], SIGNAL[b], v);
      const min = Math.min(deltaE["protan"] ?? 0, deltaE["deutan"] ?? 0, deltaE["tritan"] ?? 0);
      out.push({ a, b, deltaE, min, pass: min >= Q4.minStatePair });
    }
  }
  return out;
}

export const Q5 = {
  /** Contrast of the main mass (lightest quartile) on dark backgrounds */
  minContrast: 3,
  /** On light backgrounds: median color difference and the darkest quartile contrast floor (pastel palette exception) */
  lightMinDeltaE: 15,
  lightMinContrast: 1.5,
  quantile: 0.25,
};

export interface Contrast {
  id: string;
  bg: Record<BackgroundId, { contrast: number; medianDeltaE: number; pass: boolean; strict: boolean }>;
  pass: boolean;
  strictAll: boolean;
}

export function contrast(r: Recipe): Contrast {
  const size = 48;
  const ras = rasterIcon(r, size);
  const out = {} as Contrast["bg"];
  let pass = true;
  let strictAll = true;
  for (const [k, hex] of Object.entries(BACKGROUNDS) as [BackgroundId, string][]) {
    const bg = hexToRgb(hex);
    const bgL = luminance(bg);
    const bgLab = rgbToLab(bg);
    const lums: number[] = [];
    const des: number[] = [];
    for (let i = 0; i < size * size; i++) {
      const a = (ras.px[i * 4 + 3] ?? 0) / 255;
      if (a < 0.5) continue;
      const c = [0, 1, 2].map((j) => (ras.px[i * 4 + j] ?? 0) * a + (bg[j] ?? 0) * (1 - a)) as unknown as RGB;
      lums.push(luminance(c));
      des.push(deltaE2000(rgbToLab(c), bgLab));
    }
    lums.sort((x, y) => x - y);
    des.sort((x, y) => x - y);
    const light = bgL > 0.4;
    const q = light ? (lums[Math.floor(lums.length * Q5.quantile)] ?? bgL) : (lums[Math.floor(lums.length * (1 - Q5.quantile))] ?? bgL);
    const cr = contrastRatio(q, bgL);
    const med = des[Math.floor(des.length / 2)] ?? 0;
    const strict = cr >= Q5.minContrast;
    const ok = light ? strict || (med >= Q5.lightMinDeltaE && cr >= Q5.lightMinContrast) : strict;
    out[k] = { contrast: cr, medianDeltaE: med, pass: ok, strict };
    if (!ok) pass = false;
    if (!strict) strictAll = false;
  }
  return { id: r.id, bg: out, pass, strictAll };
}
