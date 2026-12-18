import type { Env, FilterSpec, NoiseColor, NoiseLayer, ToneLayer, Wave } from "./recipe";

/** Small helpers that shorten recipe authoring. */

export const env = (a: number, d: number, peak: number, h = 0): Env => (h > 0 ? { a, d, peak, h } : { a, d, peak });

export const lp = (freq: number, q = 0.7, to?: number): FilterSpec => (to === undefined ? { type: "lowpass", freq, q } : { type: "lowpass", freq, q, to });
export const hp = (freq: number, q = 0.7, to?: number): FilterSpec => (to === undefined ? { type: "highpass", freq, q } : { type: "highpass", freq, q, to });
export const bp = (freq: number, q = 1, to?: number): FilterSpec => (to === undefined ? { type: "bandpass", freq, q } : { type: "bandpass", freq, q, to });

export interface ToneOpts {
  to?: number;
  glide?: number;
  filter?: FilterSpec;
  fm?: { ratio: number; index: number; decay: number };
  vibrato?: { rate: number; cents: number };
}

export function tone(wave: Wave, freq: number, start: number, e: Env, o: ToneOpts = {}): ToneLayer {
  const t: ToneLayer = { kind: "tone", wave, freq, start, env: e };
  if (o.to !== undefined) t.to = o.to;
  if (o.glide !== undefined) t.glide = o.glide;
  if (o.filter) t.filter = o.filter;
  if (o.fm) t.fm = o.fm;
  if (o.vibrato) t.vibrato = o.vibrato;
  return t;
}

export function noise(color: NoiseColor, start: number, e: Env, filter: FilterSpec): NoiseLayer {
  return { kind: "noise", color, start, env: e, filter };
}
