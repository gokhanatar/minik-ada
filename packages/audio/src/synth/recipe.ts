/**
 * Ses reçetesi: WebAudio düğümlerine çevrilecek saf veri (docs/34 §3.12 reçete aileleri).
 * Reçeteyi üretmek deterministiktir ve tarayıcı gerektirmez; çalmak `render.ts`'in işidir.
 */

export type Wave = "sine" | "triangle" | "square" | "sawtooth";
export type NoiseColor = "white" | "pink" | "brown";

export interface Env {
  /** Saldırı (sn). Ani ses yok: en az 3 ms (docs/34 §3.10). */
  a: number;
  /** Tepede bekleme (sn). */
  h?: number;
  /** Tepeden sessizliğe (-60 dB) üstel sönüm (sn). */
  d: number;
  /** Tepe kazancı 0..1. */
  peak: number;
}

export interface FilterSpec {
  type: "lowpass" | "highpass" | "bandpass" | "peaking";
  freq: number;
  /** Süzgeç frekansının zarf boyunca gideceği hedef (pluck, hışırtı). */
  to?: number;
  q: number;
  /** Yalnız `peaking` için dB. */
  gainDb?: number;
}

export interface ToneLayer {
  kind: "tone";
  wave: Wave;
  freq: number;
  /** Perde süzülmesi hedefi (Hz). */
  to?: number;
  /** Süzülme süresi (sn); yoksa zarfın tamamı. */
  glide?: number;
  start: number;
  env: Env;
  filter?: FilterSpec;
  /** FM: modülatör freq*ratio, sapma freq*index, `decay` sn'de söner (çan, kalimba, metal). */
  fm?: { ratio: number; index: number; decay: number };
  vibrato?: { rate: number; cents: number };
}

export interface NoiseLayer {
  kind: "noise";
  color: NoiseColor;
  start: number;
  env: Env;
  filter: FilterSpec;
}

export type Layer = ToneLayer | NoiseLayer;

export interface Recipe {
  layers: Layer[];
  /** Genel kazanç (doğrusal). */
  gain: number;
}

export const MIN_ATTACK = 0.003;
/** Efekt tepe sınırı -6 dBFS (docs/34 §3.10). */
export const PEAK_MAX = 0.5;
/** Tiz sınırı (docs/34 §3.10). */
export const TREBLE_MAX = 9000;

export const EMPTY: Recipe = { layers: [], gain: 1 };

export function envEnd(e: Env): number {
  return e.a + (e.h ?? 0) + e.d;
}

export function layerEnd(l: Layer): number {
  return l.start + envEnd(l.env);
}

export function recipeDuration(r: Recipe): number {
  let end = 0;
  for (const l of r.layers) end = Math.max(end, layerEnd(l));
  return end;
}

const LN_SILENCE = Math.log(0.001);

/** Zarfın t anındaki göreli değeri (0..1). */
export function envAt(e: Env, t: number): number {
  if (t < 0) return 0;
  if (t < e.a) return t / e.a;
  const h = e.h ?? 0;
  if (t < e.a + h) return 1;
  const td = t - e.a - h;
  if (td > e.d) return 0;
  return Math.exp((LN_SILENCE * td) / Math.max(1e-4, e.d));
}

/**
 * Tepe tahmini: her katmanın tepe anında üst üste binen katmanların toplamı.
 * Faz iptali yok sayılır (kötümser), bu yüzden sınırın altında kalan reçete kırpılmaz.
 */
export function recipePeak(r: Recipe): number {
  let peak = 0;
  for (const li of r.layers) {
    const t = li.start + li.env.a;
    let sum = 0;
    for (const lj of r.layers) sum += lj.env.peak * envAt(lj.env, t - lj.start);
    peak = Math.max(peak, sum);
  }
  return peak * r.gain;
}

export function scaleGain(r: Recipe, k: number): Recipe {
  return { layers: r.layers, gain: r.gain * k };
}

/** Tepe `max`ı aşıyorsa genel kazancı indir. */
export function normalizePeak(r: Recipe, max = PEAK_MAX): Recipe {
  const p = recipePeak(r);
  return p > max ? scaleGain(r, max / p) : r;
}

export function shift(layers: readonly Layer[], dt: number): Layer[] {
  return layers.map((l) => ({ ...l, start: l.start + dt }));
}

export function gainLayers(layers: readonly Layer[], k: number): Layer[] {
  return layers.map((l) => ({ ...l, env: { ...l.env, peak: l.env.peak * k } }));
}

const clampF = (f: number): number => Math.max(20, Math.min(TREBLE_MAX, f));

function transposeFilter(f: FilterSpec, ratio: number): FilterSpec {
  const out: FilterSpec = { ...f, freq: clampF(f.freq * ratio) };
  if (f.to !== undefined) out.to = clampF(f.to * ratio);
  return out;
}

/** Perde kaydırma (yarım ton). Süzgeçler de birlikte kayar ki tını korunsun. */
export function transposeLayers(layers: readonly Layer[], semitones: number): Layer[] {
  if (semitones === 0) return [...layers];
  const k = Math.pow(2, semitones / 12);
  return layers.map((l): Layer => {
    if (l.kind === "noise") return { ...l, filter: transposeFilter(l.filter, k) };
    const t: ToneLayer = { ...l, freq: l.freq * k };
    if (l.to !== undefined) t.to = l.to * k;
    if (l.filter) t.filter = transposeFilter(l.filter, k);
    return t;
  });
}

export function transpose(r: Recipe, semitones: number): Recipe {
  return { layers: transposeLayers(r.layers, semitones), gain: r.gain };
}

/** Güvenlik kuralları: en az 3 ms saldırı, süzgeç ve perde tiz sınırının altında. */
export function sanitize(r: Recipe): Recipe {
  return {
    gain: r.gain,
    layers: r.layers.map((l): Layer => {
      const env = { ...l.env, a: Math.max(MIN_ATTACK, l.env.a), d: Math.max(0.005, l.env.d) };
      if (l.kind === "noise") return { ...l, env, filter: transposeFilter(l.filter, 1) };
      const t: ToneLayer = { ...l, env, freq: Math.min(l.freq, TREBLE_MAX - 1000) };
      if (l.to !== undefined) t.to = Math.max(20, Math.min(l.to, TREBLE_MAX - 1000));
      if (l.filter) t.filter = transposeFilter(l.filter, 1);
      return t;
    }),
  };
}

/** Katmanların ağırlıklı ortalama frekansı (tını "parlaklığı" kaba ölçüsü; testler için). */
export function centroid(r: Recipe): number {
  let w = 0;
  let s = 0;
  for (const l of r.layers) {
    const weight = l.env.peak * envEnd(l.env);
    const f = l.kind === "tone" ? (l.freq + (l.to ?? l.freq)) / 2 : l.filter.type === "highpass" ? l.filter.freq * 1.5 : l.filter.freq;
    s += weight * Math.log2(f);
    w += weight;
  }
  return w > 0 ? Math.pow(2, s / w) : 0;
}

/** Ağırlıklı perde yönü: >0 yükselen, <0 alçalan (yarım ton). */
export function pitchMotion(r: Recipe): number {
  let w = 0;
  let s = 0;
  for (const l of r.layers) {
    const weight = l.env.peak * envEnd(l.env);
    let st = 0;
    if (l.kind === "tone" && l.to !== undefined) st = 12 * Math.log2(l.to / l.freq);
    else if (l.kind === "noise" && l.filter.to !== undefined) st = 12 * Math.log2(l.filter.to / l.filter.freq);
    s += weight * st;
    w += weight;
  }
  return w > 0 ? s / w : 0;
}

/** Karşılaştırma için kararlı özet. */
export function signature(r: Recipe): string {
  const q = (x: number): number => Math.round(x * 1000) / 1000;
  return JSON.stringify(r, (_k, v: unknown) => (typeof v === "number" ? q(v) : v));
}
