import type { AudioEngine } from "../engine/engine";
import { instrumentLayers } from "../synth/instruments";
import { renderRecipe } from "../synth/render";
import { MusicConductor, type MusicContext, type MusicPrefs, type Phrase } from "./conductor";
import { BARS } from "./patterns";
import { barNotes, layerKey, type BarPick, type ScheduledNote } from "./schedule";

/**
 * Music player (docs/34 §3.3): wakes every 25 ms and schedules 120 ms ahead; timing follows
 * the context clock. Layer transitions happen at a bar boundary: 2 bars fade-out + 2 bars
 * fade-in. While the music bus is muted or the context is suspended, it schedules nothing (CPU 0).
 */

export interface MusicPlayerOptions {
  seed: number;
  context: MusicContext;
  lookahead?: number;
  wakeMs?: number;
  /** Concurrent music note limit (12 on the minimum-spec device). */
  maxNotes?: number;
}

const LAYER_LEVEL: Record<string, number> = { base: 1, cue: 0.9 };
const NOTE_GAIN = 0.42;
/** A note that is this late still plays (stutter compensation). */
const LATE_OK = 0.3;
/** On a stall longer than this, the queue is dropped and playback restarts at a bar boundary. */
const STALL_RESYNC = 0.5;

interface LayerBus {
  gain: GainNode;
  fadingOut: boolean;
  deadAt: number;
}

export class MusicPlayer {
  readonly conductor: MusicConductor;
  private timer: ReturnType<typeof setInterval> | null = null;
  private wanted = false;
  private nextBar = 0;
  private lastTick = 0;
  private bar = 0;
  private phrase: Phrase | null = null;
  private bpm = 84;
  private queue: ScheduledNote[] = [];
  private readonly layers = new Map<string, LayerBus>();
  private readonly ends: number[] = [];
  private readonly offStatus: () => void;
  private readonly lookahead: number;
  private readonly wakeMs: number;
  private readonly maxNotes: number;
  /** Diagnostics: scheduler latency and dropped notes. */
  readonly stats = { resyncs: 0, dropped: 0, played: 0 };

  constructor(
    private readonly engine: AudioEngine,
    opts: MusicPlayerOptions,
  ) {
    this.conductor = new MusicConductor(opts.seed, opts.context, engine.now());
    this.lookahead = opts.lookahead ?? 0.12;
    this.wakeMs = opts.wakeMs ?? 25;
    this.maxNotes = opts.maxNotes ?? 12;
    this.offStatus = engine.onStatus((s) => (s === "running" ? this.refresh() : this.idle()));
  }

  get playing(): boolean {
    return this.wanted;
  }

  get running(): boolean {
    return this.timer !== null;
  }

  start(): void {
    this.wanted = true;
    this.refresh();
  }

  stop(): void {
    this.wanted = false;
    this.idle();
    const ctx = this.engine.context;
    const t = ctx?.currentTime ?? 0;
    for (const l of this.layers.values()) {
      l.gain.gain.cancelScheduledValues(t);
      l.gain.gain.setTargetAtTime(0, t, 0.3);
      l.fadingOut = true;
      l.deadAt = t + 2;
    }
    this.bar = 0;
    this.phrase = null;
  }

  setContext(c: Partial<MusicContext>): void {
    this.conductor.setContext(c, this.engine.now());
  }

  /** Island music preference (Music Studio); takes effect at the next pattern/bar boundary. */
  setPrefs(p: MusicPrefs): void {
    this.conductor.setPrefs(p);
  }

  /** Called when the bus/context changes: restarts the scheduler if needed. */
  refresh(): void {
    const ok = this.wanted && this.engine.status === "running" && this.engine.busLevel("music") > 0;
    if (!ok) {
      this.idle();
      return;
    }
    if (this.timer) return;
    // Resume from the next bar boundary (returning from suspend, sound turned on).
    this.queue = [];
    this.nextBar = this.engine.now() + 0.05;
    this.lastTick = this.engine.now();
    this.timer = setInterval(() => this.tick(), this.wakeMs);
  }

  private idle(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.queue = [];
  }

  private layerBus(key: string, t: number): LayerBus | null {
    const hit = this.layers.get(key);
    if (hit) return hit;
    const ctx = this.engine.context;
    const dest = this.engine.busInput("music");
    if (!ctx || !dest) return null;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.connect(dest);
    const l: LayerBus = { gain, fadingOut: false, deadAt: Number.POSITIVE_INFINITY };
    this.layers.set(key, l);
    return l;
  }

  private crossfade(keys: ReadonlySet<string>, t: number, barDur: number): void {
    const fade = 2 * barDur;
    for (const k of keys) {
      const l = this.layerBus(k, t);
      if (!l) continue;
      if (l.fadingOut || l.gain.gain.value === 0) {
        l.gain.gain.cancelScheduledValues(t);
        l.gain.gain.setValueAtTime(l.gain.gain.value, t);
        l.gain.gain.linearRampToValueAtTime(LAYER_LEVEL[k] ?? 0.7, t + (k === "cue" ? 0.01 : fade));
        l.fadingOut = false;
        l.deadAt = Number.POSITIVE_INFINITY;
      }
    }
    for (const [k, l] of this.layers) {
      if (keys.has(k) || l.fadingOut) continue;
      l.gain.gain.cancelScheduledValues(t);
      l.gain.gain.setValueAtTime(l.gain.gain.value, t);
      l.gain.gain.linearRampToValueAtTime(0, t + fade);
      l.fadingOut = true;
      l.deadAt = t + fade + 4;
    }
  }

  private pruneLayers(now: number): void {
    for (const [k, l] of this.layers) {
      if (l.fadingOut && now > l.deadAt) {
        l.gain.disconnect();
        this.layers.delete(k);
      }
    }
  }

  private prepareBar(t: number): void {
    if (this.bar === 0) {
      this.phrase = this.conductor.startPhrase(t);
      if (this.phrase.kind === "breath") {
        // Breath: ambience only. Layers fade out over 2 s.
        this.crossfade(new Set(), t, 1);
        this.nextBar = t + this.phrase.seconds;
        return;
      }
      this.bpm = this.phrase.bpm;
    }
    const phrase = this.phrase;
    if (!phrase || phrase.kind !== "music") return;
    const barDur = (4 * 60) / this.bpm;
    const picks: BarPick[] = [{ slot: "base", key: "base", ix: phrase.base.ix, variant: phrase.base.variant }, ...this.conductor.layersAt(t)];
    const keys = new Set(picks.map((p) => layerKey(p)));
    if (phrase.cue && this.bar < 4) keys.add("cue");
    this.crossfade(keys, t, barDur);
    this.queue.push(...barNotes(picks, this.bar, this.bpm, t, phrase.cue));
    this.queue.sort((a, b) => a.t - b.t);
    this.bar = (this.bar + 1) % BARS;
    this.nextBar = t + barDur;
  }

  private tick(): void {
    const ctx = this.engine.context;
    if (!ctx || this.engine.status !== "running" || this.engine.busLevel("music") <= 0) {
      this.idle();
      return;
    }
    const now = ctx.currentTime;
    const gap = now - this.lastTick;
    this.lastTick = now;
    if (gap > STALL_RESYNC) {
      // Long stall: half-played notes are dropped and the bar grid is rebuilt from now.
      this.stats.resyncs++;
      this.stats.dropped += this.queue.length;
      this.queue = [];
      this.nextBar = now + 0.05;
    }
    while (this.nextBar < now + this.lookahead) this.prepareBar(this.nextBar);
    while (this.queue.length > 0 && this.queue[0]!.t < now + this.lookahead) {
      const n = this.queue.shift()!;
      if (n.t < now - LATE_OK) {
        this.stats.dropped++;
        continue;
      }
      this.playNote(n, Math.max(n.t, now));
    }
    this.pruneLayers(now);
  }

  private playNote(n: ScheduledNote, t: number): void {
    const ctx = this.engine.context;
    if (!ctx) return;
    while (this.ends.length > 0 && this.ends[0]! <= t) this.ends.shift();
    if (this.ends.length >= this.maxNotes) {
      this.stats.dropped++;
      return;
    }
    const l = this.layerBus(n.layer, t);
    if (!l) return;
    const v = renderRecipe(ctx, { layers: instrumentLayers(n.instrument, n.midi, n.vel, n.dur), gain: NOTE_GAIN }, l.gain, t);
    this.ends.push(v.end);
    this.ends.sort((a, b) => a - b);
    this.stats.played++;
  }

  dispose(): void {
    this.stop();
    this.offStatus();
    for (const l of this.layers.values()) l.gain.disconnect();
    this.layers.clear();
  }
}
