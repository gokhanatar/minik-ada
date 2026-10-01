import { BUSES, busGain, DEFAULT_VOLUME, DUCKS, duckDbFor, SFX_BUSES, type BusId, type DuckKind, type VolumeSettings } from "../buses";
import { buildCue, CUES, type CueId, type CueParams } from "../synth/cues";
import { recipeDuration, TREBLE_MAX, type Recipe } from "../synth/recipe";
import { renderRecipe, type RenderedVoice } from "../synth/render";
import { DEFAULT_POOL, VoicePool, type PoolOptions, type VoiceMeta } from "./voice-pool";

/**
 * Ses motoru (docs/34 §3.1, §3.11): tek AudioContext, 7 veri yolu -> ana kazanç -> sınırlayıcı.
 * Bağlam ilk kullanıcı dokunuşunda açılır (iOS/WebView kilidi), arka planda askıya alınır.
 * Oyun sessiz de eksiksiz çalışır: bağlam yoksa `play` sessizce hiçbir şey yapmaz.
 */

export type EngineStatus = "locked" | "running" | "suspended" | "closed";

export interface EngineOptions {
  /** Test için sahte bağlam; varsayılan `new AudioContext({ latencyHint: "interactive" })`. */
  createContext?: () => AudioContext;
  volume?: VolumeSettings;
  pool?: Partial<PoolOptions>;
  log?: (ev: string, data?: Record<string, string | number | boolean>) => void;
}

export interface PlayOptions {
  /** -1..1 ekran konumundan sol-sağ (mono ayarında yok sayılır). */
  pan?: number;
  /** Şimdiden gecikme (sn), sağanak dizileri için. */
  delay?: number;
  /** Ek kazanç (uzaklık), doğrusal. */
  gain?: number;
}

interface BusNodes {
  input: GainNode;
}

const CACHE_MAX = 160;

function defaultContext(): AudioContext {
  const Ctor = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
    (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) throw new Error("WebAudio yok");
  return new Ctor({ latencyHint: "interactive" });
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private sfxTone: BiquadFilterNode | null = null;
  private readonly buses = new Map<BusId, BusNodes>();
  private readonly pool: VoicePool;
  private readonly voices = new Map<number, RenderedVoice>();
  private readonly cache = new Map<string, Recipe>();
  private readonly ducks = new Map<DuckKind, number>();
  private readonly listeners = new Set<(s: EngineStatus) => void>();
  private readonly detach: Array<() => void> = [];
  private volume: VolumeSettings;
  private unlocked = false;
  private hidden = false;
  private disposed = false;

  constructor(private readonly opts: EngineOptions = {}) {
    this.volume = opts.volume ?? DEFAULT_VOLUME;
    this.pool = new VoicePool({ ...DEFAULT_POOL, ...opts.pool });
  }

  get status(): EngineStatus {
    if (this.disposed || this.ctx?.state === "closed") return "closed";
    if (!this.ctx || !this.unlocked) return "locked";
    return this.ctx.state === "running" ? "running" : "suspended";
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  get activeVoices(): number {
    this.pool.prune(this.now());
    return this.pool.size;
  }

  get droppedVoices(): number {
    return this.pool.dropped;
  }

  now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  onStatus(fn: (s: EngineStatus) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    const s = this.status;
    for (const fn of this.listeners) fn(s);
  }

  /** Bağlamı ve veri yolu grafiğini kurar (henüz askıda olabilir). */
  private ensureContext(): AudioContext | null {
    if (this.ctx || this.disposed) return this.ctx;
    let ctx: AudioContext;
    try {
      ctx = (this.opts.createContext ?? defaultContext)();
    } catch (e) {
      this.opts.log?.("audio_unavailable", { err: String(e) });
      return null;
    }
    this.ctx = ctx;
    const t = ctx.currentTime;
    // Ana çıkış sınırlayıcı: -3 dBFS, 12:1, 3 ms / 150 ms (docs/34 §3.10).
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.setValueAtTime(-3, t);
    limiter.knee.setValueAtTime(0, t);
    limiter.ratio.setValueAtTime(12, t);
    limiter.attack.setValueAtTime(0.003, t);
    limiter.release.setValueAtTime(0.15, t);
    limiter.connect(ctx.destination);
    const master = ctx.createGain();
    master.connect(limiter);
    // Efekt yolları için ortak tiz süzgeci (9 kHz üstü kısılır).
    const sfxTone = ctx.createBiquadFilter();
    sfxTone.type = "lowpass";
    sfxTone.frequency.setValueAtTime(TREBLE_MAX, t);
    sfxTone.Q.setValueAtTime(0.5, t);
    sfxTone.connect(master);
    this.limiter = limiter;
    this.master = master;
    this.sfxTone = sfxTone;
    for (const b of BUSES) {
      const input = ctx.createGain();
      input.connect(SFX_BUSES.has(b) ? sfxTone : master);
      this.buses.set(b, { input });
    }
    this.applyGains(0);
    ctx.onstatechange = () => {
      this.opts.log?.("audio_state", { state: ctx.state });
      this.emit();
    };
    return ctx;
  }

  /**
   * Kilit açma: kullanıcı dokunuşu içinde çağrılmalı (docs/34 §3.11). iOS için sessiz tek
   * örneklik tampon çalınır. Başarılıysa true.
   */
  async unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || this.disposed) return false;
    this.unlocked = true;
    if (this.hidden) return false;
    try {
      const b = ctx.createBufferSource();
      b.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      b.connect(ctx.destination);
      b.onended = () => b.disconnect();
      b.start(0);
      b.stop(ctx.currentTime + 0.05);
      if (ctx.state !== "running") await ctx.resume();
    } catch (e) {
      this.opts.log?.("audio_resume_failed", { err: String(e) });
    }
    this.emit();
    return ctx.state === "running";
  }

  /**
   * İlk dokunuşta kilit açar; kesinti (arama, asistan) sonrası da her dokunuşta yeniden dener.
   */
  attachUnlock(target: EventTarget): () => void {
    const handler = (): void => {
      if (this.disposed || this.hidden) return;
      if (!this.ctx || this.ctx.state !== "running") void this.unlock();
    };
    const evs = ["pointerdown", "touchend", "keydown", "click"];
    for (const e of evs) target.addEventListener(e, handler, { passive: true, capture: true });
    const off = (): void => {
      for (const e of evs) target.removeEventListener(e, handler, { capture: true });
    };
    this.detach.push(off);
    return off;
  }

  /** Arka plan / ön plan (docs/34 §3.11): görünmezken askıya al, dönünce sürdür. */
  attachLifecycle(doc: Document): () => void {
    const onVis = (): void => {
      if (doc.hidden) void this.suspend();
      else void this.resume();
    };
    const onHide = (): void => void this.suspend();
    const onShow = (): void => void this.resume();
    doc.addEventListener("visibilitychange", onVis);
    const win = doc.defaultView;
    win?.addEventListener("pagehide", onHide);
    win?.addEventListener("pageshow", onShow);
    const off = (): void => {
      doc.removeEventListener("visibilitychange", onVis);
      win?.removeEventListener("pagehide", onHide);
      win?.removeEventListener("pageshow", onShow);
    };
    this.detach.push(off);
    return off;
  }

  async suspend(): Promise<void> {
    this.hidden = true;
    const ctx = this.ctx;
    if (ctx && ctx.state === "running") {
      try {
        await ctx.suspend();
      } catch {
        // Bazı WebView'lar askıya almayı reddedebilir; ses yine de durur gibi davranırız.
      }
    }
    this.emit();
  }

  async resume(): Promise<void> {
    this.hidden = false;
    const ctx = this.ctx;
    if (ctx && this.unlocked && ctx.state !== "running" && ctx.state !== "closed") {
      try {
        await ctx.resume();
      } catch {
        // Kullanıcı dokunuşu gerekirse `attachUnlock` bir sonraki dokunuşta dener.
      }
    }
    this.emit();
  }

  setVolume(v: VolumeSettings): void {
    this.volume = v;
    this.applyGains(0.05);
  }

  getVolume(): VolumeSettings {
    return this.volume;
  }

  /** Veri yolunun şu anki hedef kazancı (kısma dahil). */
  busLevel(bus: BusId): number {
    return busGain(this.volume, bus, duckDbFor(bus, this.activeDucks()));
  }

  private activeDucks(): DuckKind[] {
    const now = this.now();
    const out: DuckKind[] = [];
    for (const [k, until] of this.ducks) {
      if (until > now) out.push(k);
      else this.ducks.delete(k);
    }
    return out;
  }

  private applyGains(ramp: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const [b, n] of this.buses) {
      const g = this.busLevel(b);
      n.input.gain.cancelScheduledValues(t);
      if (ramp > 0) n.input.gain.setTargetAtTime(g, t, ramp / 3);
      else n.input.gain.setValueAtTime(g, t);
    }
    this.scheduleDuckReleases();
  }

  private scheduleDuckReleases(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const [kind, until] of this.ducks) {
      if (!Number.isFinite(until)) continue;
      const spec = DUCKS[kind];
      for (const b of spec.buses) {
        const others = [...this.ducks.keys()].filter((k) => k !== kind && (this.ducks.get(k) ?? 0) > until);
        this.buses.get(b)?.input.gain.setTargetAtTime(busGain(this.volume, b, duckDbFor(b, others)), until, spec.release / 3);
      }
    }
  }

  /**
   * Kısma (docs/34 §3.2): `hold` sn sonra bırakılır; `Infinity` ise `unduck`a kadar sürer.
   */
  duck(kind: DuckKind, hold: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.ducks.set(kind, t + hold);
    const spec = DUCKS[kind];
    for (const b of spec.buses) {
      const p = this.buses.get(b)?.input.gain;
      if (!p) continue;
      p.cancelScheduledValues(t);
      p.setTargetAtTime(this.busLevel(b), t, spec.attack / 3);
    }
    this.scheduleDuckReleases();
  }

  unduck(kind: DuckKind): void {
    if (!this.ducks.has(kind)) return;
    this.ducks.delete(kind);
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const spec = DUCKS[kind];
    for (const b of spec.buses) {
      const p = this.buses.get(b)?.input.gain;
      p?.cancelScheduledValues(t);
      p?.setTargetAtTime(this.busLevel(b), t, spec.release / 3);
    }
  }

  /** Müzik çalıcı gibi kendi düğümlerini kuranlar için veri yolu girişi. */
  busInput(bus: BusId): AudioNode | null {
    return this.buses.get(bus)?.input ?? null;
  }

  /** Reçete önbelleği: aynı parametreyle yeniden sentez hesabı yapılmaz (ana iş parçacığı bütçesi). */
  recipe(id: CueId, params: CueParams = {}): Recipe {
    const key = `${id}|${JSON.stringify(params)}`;
    const hit = this.cache.get(key);
    if (hit) {
      this.cache.delete(key);
      this.cache.set(key, hit);
      return hit;
    }
    const r = buildCue(id, params);
    this.cache.set(key, r);
    if (this.cache.size > CACHE_MAX) this.cache.delete(this.cache.keys().next().value as string);
    return r;
  }

  /** Bir ses olayını çalar. Kilitliyse, askıdaysa veya veri yolu sessizse hiçbir şey yapmaz. */
  play(id: CueId, params: CueParams = {}, o: PlayOptions = {}): number | null {
    const def = CUES[id];
    const key = params.material && def.sized ? `${id}:${params.material}` : id;
    return this.playRecipe(this.recipe(id, params), { key, bus: def.bus, priority: def.priority, maxInstances: def.maxInstances, cooldownMs: def.cooldownMs }, o);
  }

  playRecipe(recipe: Recipe, meta: VoiceMeta, o: PlayOptions = {}): number | null {
    const ctx = this.ctx;
    if (!ctx || this.status !== "running" || recipe.layers.length === 0) return null;
    if (this.busLevel(meta.bus) <= 0) return null;
    const bus = this.buses.get(meta.bus);
    if (!bus) return null;
    const t0 = ctx.currentTime + Math.max(0, o.delay ?? 0);
    const dur = recipeDuration(recipe) + 0.02;
    const adm = this.pool.admit(meta, t0, dur, recipe.gain * (o.gain ?? 1));
    if (!adm.ok) return null;
    for (const sid of adm.steal) {
      this.voices.get(sid)?.stop(0.03);
      this.voices.delete(sid);
    }
    const id = adm.id;
    const pan = this.volume.mono ? 0 : (o.pan ?? 0) * 0.6;
    const voice = renderRecipe(ctx, recipe, bus.input, t0, {
      gain: o.gain ?? 1,
      pan,
      onDone: () => {
        this.voices.delete(id);
        this.pool.release(id);
      },
    });
    if (!voice.done) this.voices.set(id, voice);
    return id;
  }

  stopAll(fade = 0.03): void {
    for (const v of this.voices.values()) v.stop(fade);
    this.voices.clear();
    this.pool.clear();
  }

  dispose(): void {
    if (this.disposed) return;
    this.stopAll(0.01);
    for (const off of this.detach) off();
    this.detach.length = 0;
    this.disposed = true;
    const ctx = this.ctx;
    if (ctx) {
      ctx.onstatechange = null;
      for (const n of this.buses.values()) n.input.disconnect();
      this.sfxTone?.disconnect();
      this.master?.disconnect();
      this.limiter?.disconnect();
      void ctx.close().catch(() => undefined);
    }
    this.buses.clear();
    this.emit();
    this.listeners.clear();
  }
}
