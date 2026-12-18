import { BUS_VOICE_LIMIT, type BusId } from "../buses";

/**
 * Voice pool and priority (docs/34 §3.10): concurrent voice budget, per-bus limit, per-event
 * `maxInstances` and `cooldownMs`, max voices per second. Pure logic; time is passed in (s).
 */

export interface VoiceMeta {
  /** Key for cooldown and instance counting (e.g. "build.place:wood"). */
  key: string;
  bus: BusId;
  priority: number;
  maxInstances: number;
  cooldownMs: number;
}

export interface ActiveVoice {
  id: number;
  key: string;
  bus: BusId;
  priority: number;
  start: number;
  end: number;
  gain: number;
}

export type Admit = { ok: true; id: number; steal: number[] } | { ok: false; reason: "cooldown" | "rate" | "busy" };

export interface PoolOptions {
  /** Total concurrent voices (16 on the minimum-spec device). */
  maxVoices: number;
  /** Max new voices per second (pile-up protection). */
  maxPerSecond: number;
  busLimits: Readonly<Record<BusId, number>>;
  /** This priority and above are exempt from the rate limit (status sounds carry information, K18). */
  rateExemptPriority: number;
}

export const DEFAULT_POOL: PoolOptions = { maxVoices: 16, maxPerSecond: 24, busLimits: BUS_VOICE_LIMIT, rateExemptPriority: 8 };

/** Sliding window: voice starts within the last 1 s. */
export class RateLimiter {
  private readonly times: number[] = [];
  constructor(
    private readonly perSecond: number,
    private readonly window = 1,
  ) {}

  allow(now: number): boolean {
    while (this.times.length > 0 && now - this.times[0]! >= this.window) this.times.shift();
    return this.times.length < this.perSecond;
  }

  hit(now: number): void {
    this.times.push(now);
  }

  get count(): number {
    return this.times.length;
  }
}

export class VoicePool {
  private readonly active = new Map<number, ActiveVoice>();
  private readonly lastStart = new Map<string, number>();
  private readonly rate: RateLimiter;
  private nextId = 1;
  dropped = 0;

  constructor(private readonly opts: PoolOptions = DEFAULT_POOL) {
    this.rate = new RateLimiter(opts.maxPerSecond);
  }

  get size(): number {
    return this.active.size;
  }

  voices(): ActiveVoice[] {
    return [...this.active.values()];
  }

  prune(now: number): void {
    for (const [id, v] of this.active) if (v.end <= now) this.active.delete(id);
  }

  release(id: number): void {
    this.active.delete(id);
  }

  /** Voice to cut: lowest priority first, then oldest, then quietest. */
  private victim(cands: ActiveVoice[], priority: number, exclude: ReadonlySet<number>): ActiveVoice | undefined {
    let best: ActiveVoice | undefined;
    for (const v of cands) {
      if (exclude.has(v.id) || v.priority > priority) continue;
      if (!best || v.priority < best.priority || (v.priority === best.priority && (v.start < best.start || (v.start === best.start && v.gain < best.gain)))) best = v;
    }
    return best;
  }

  admit(meta: VoiceMeta, now: number, duration: number, gain = 1): Admit {
    this.prune(now);
    const last = this.lastStart.get(meta.key);
    if (last !== undefined && meta.cooldownMs > 0 && (now - last) * 1000 < meta.cooldownMs) return this.drop("cooldown");
    if (meta.priority < this.opts.rateExemptPriority && !this.rate.allow(now)) return this.drop("rate");

    const steal = new Set<number>();
    const live = (): ActiveVoice[] => [...this.active.values()].filter((v) => !steal.has(v.id));

    // Instance limit for the same sound: the oldest voice makes way for the new one.
    const same = live().filter((v) => v.key === meta.key);
    if (same.length >= meta.maxInstances) {
      same.sort((a, b) => a.start - b.start);
      for (let i = 0; i <= same.length - meta.maxInstances; i++) steal.add(same[i]!.id);
    }

    const busLimit = this.opts.busLimits[meta.bus];
    while (live().filter((v) => v.bus === meta.bus).length >= busLimit) {
      const v = this.victim(live().filter((x) => x.bus === meta.bus), meta.priority, steal);
      if (!v) return this.drop("busy");
      steal.add(v.id);
    }
    while (live().length >= this.opts.maxVoices) {
      const v = this.victim(live(), meta.priority, steal);
      if (!v) return this.drop("busy");
      steal.add(v.id);
    }

    for (const id of steal) this.active.delete(id);
    const id = this.nextId++;
    this.active.set(id, { id, key: meta.key, bus: meta.bus, priority: meta.priority, start: now, end: now + duration, gain });
    this.lastStart.set(meta.key, now);
    this.rate.hit(now);
    return { ok: true, id, steal: [...steal] };
  }

  private drop(reason: "cooldown" | "rate" | "busy"): Admit {
    this.dropped++;
    return { ok: false, reason };
  }

  clear(): void {
    this.active.clear();
  }
}
