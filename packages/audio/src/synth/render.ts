import { seeded } from "../rng";
import { envEnd, recipeDuration, type Env, type FilterSpec, type Layer, type NoiseColor, type Recipe } from "./recipe";

/**
 * Reçete -> WebAudio düğümleri. Her çalınan ses kendi düğümlerini kurar ve son kaynak
 * bittiğinde hepsinin bağlantısını keser (sızıntı yok, docs/34 §6 "Sızıntı").
 * Zamanlama yalnız `AudioContext.currentTime` üzerinden (setTimeout yok).
 */

export interface RenderedVoice {
  /** Sesin doğal bitişi (bağlam saati, sn). */
  readonly end: number;
  /** Ses çıkışı (kazanç); öncelik kesmesinde 30 ms'de söndürülür. */
  readonly out: GainNode;
  /** Erken kesme: `fade` sn'de söner, sonra kaynaklar durur. */
  stop(fade?: number): void;
  readonly done: boolean;
}

const NOISE_SECONDS = 2;
const noiseCache = new WeakMap<BaseAudioContext, Map<NoiseColor, AudioBuffer>>();

/** Deterministik gürültü tamponları (bağlam başına bir kez üretilir). */
export function noiseBuffer(ctx: BaseAudioContext, color: NoiseColor): AudioBuffer {
  let m = noiseCache.get(ctx);
  if (!m) {
    m = new Map();
    noiseCache.set(ctx, m);
  }
  const hit = m.get(color);
  if (hit) return hit;
  const len = Math.floor(ctx.sampleRate * NOISE_SECONDS);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  const r = seeded(color === "white" ? 11 : color === "pink" ? 23 : 37);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = r.signed();
    if (color === "white") d[i] = w * 0.5;
    else if (color === "pink") {
      // Paul Kellet'in ekonomik pembe gürültü süzgeci.
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11;
    } else {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    }
  }
  m.set(color, buf);
  return buf;
}

function applyEnv(p: AudioParam, e: Env, t: number, scale = 1): number {
  const peak = Math.max(1e-4, e.peak * scale);
  const h = e.h ?? 0;
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + e.a);
  if (h > 0) p.setValueAtTime(peak, t + e.a + h);
  const end = t + e.a + h + e.d;
  p.exponentialRampToValueAtTime(Math.max(1e-5, peak * 0.001), end);
  p.linearRampToValueAtTime(0, end + 0.005);
  return end + 0.005;
}

function makeFilter(ctx: BaseAudioContext, f: FilterSpec, t: number, dur: number): BiquadFilterNode {
  const n = ctx.createBiquadFilter();
  n.type = f.type;
  n.Q.setValueAtTime(f.q, t);
  n.frequency.setValueAtTime(f.freq, t);
  if (f.to !== undefined) n.frequency.exponentialRampToValueAtTime(Math.max(20, f.to), t + dur);
  if (f.type === "peaking" && f.gainDb !== undefined) n.gain.setValueAtTime(f.gainDb, t);
  return n;
}

export interface RenderOptions {
  /** Çıkış kazancı çarpanı (kazanç varyasyonu, uzaklık). */
  gain?: number;
  /** -1..1 sol-sağ; 0 ise kaydırıcı düğüm kurulmaz. */
  pan?: number;
  onDone?: () => void;
}

export function renderRecipe(ctx: BaseAudioContext, recipe: Recipe, dest: AudioNode, t0: number, o: RenderOptions = {}): RenderedVoice {
  const nodes: AudioNode[] = [];
  const sources: AudioScheduledSourceNode[] = [];
  const out = ctx.createGain();
  out.gain.setValueAtTime(recipe.gain * (o.gain ?? 1), t0);
  nodes.push(out);
  let tail: AudioNode = out;
  if (o.pan && Math.abs(o.pan) > 1e-3) {
    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(Math.max(-1, Math.min(1, o.pan)), t0);
    out.connect(pan);
    nodes.push(pan);
    tail = pan;
  }
  tail.connect(dest);

  let end = t0 + recipeDuration(recipe);
  let pending = 0;
  let done = false;
  const finish = (): void => {
    if (done) return;
    done = true;
    for (const n of nodes) n.disconnect();
    nodes.length = 0;
    sources.length = 0;
    o.onDone?.();
  };
  const track = (s: AudioScheduledSourceNode): void => {
    pending++;
    s.onended = () => {
      s.onended = null;
      if (--pending === 0) finish();
    };
    sources.push(s);
  };

  recipe.layers.forEach((l: Layer, ix) => {
    const t = t0 + l.start;
    const dur = envEnd(l.env);
    const amp = ctx.createGain();
    nodes.push(amp);
    const stopAt = applyEnv(amp.gain, l.env, t) + 0.01;
    end = Math.max(end, stopAt);
    let head: AudioNode = amp;
    if (l.filter) {
      const f = makeFilter(ctx, l.filter, t, dur);
      f.connect(amp);
      nodes.push(f);
      head = f;
    }
    amp.connect(out);

    if (l.kind === "noise") {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(ctx, l.color);
      src.loop = true;
      src.connect(head);
      nodes.push(src);
      // Katman sırasından deterministik başlangıç noktası: üst üste binen gürültüler aynı olmasın.
      src.start(t, (ix * 0.173) % (NOISE_SECONDS - 0.5));
      src.stop(stopAt);
      track(src);
      return;
    }

    const osc = ctx.createOscillator();
    osc.type = l.wave;
    osc.frequency.setValueAtTime(l.freq, t);
    if (l.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, l.to), t + (l.glide ?? dur));
    osc.connect(head);
    nodes.push(osc);
    if (l.fm) {
      const mod = ctx.createOscillator();
      const depth = ctx.createGain();
      mod.frequency.setValueAtTime(l.freq * l.fm.ratio, t);
      depth.gain.setValueAtTime(l.freq * l.fm.index, t);
      depth.gain.exponentialRampToValueAtTime(Math.max(1e-3, l.freq * l.fm.index * 0.01), t + Math.max(0.005, l.fm.decay));
      mod.connect(depth);
      depth.connect(osc.frequency);
      nodes.push(mod, depth);
      mod.start(t);
      mod.stop(stopAt);
      track(mod);
    }
    if (l.vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.setValueAtTime(l.vibrato.rate, t);
      depth.gain.setValueAtTime(l.vibrato.cents, t);
      lfo.connect(depth);
      depth.connect(osc.detune);
      nodes.push(lfo, depth);
      lfo.start(t);
      lfo.stop(stopAt);
      track(lfo);
    }
    osc.start(t);
    osc.stop(stopAt);
    track(osc);
  });

  if (pending === 0) {
    // Boş reçete (ör. kumaş soket yakalaması): düğümleri hemen bırak.
    finish();
  }

  return {
    get end() {
      return end;
    },
    out,
    get done() {
      return done;
    },
    stop(fade = 0.03) {
      if (done) return;
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + fade);
      for (const s of sources) {
        try {
          s.stop(now + fade + 0.005);
        } catch {
          // Zaten durmuş kaynak: yok say.
        }
      }
      end = Math.min(end, now + fade + 0.005);
    },
  };
}
