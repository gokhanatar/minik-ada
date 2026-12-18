/**
 * Adaptive quality (docs/00 §7.6 "step down gradually when FPS drops"). Pure: takes frame times and
 * returns the new tier when the tier changes. Dropping is fast (short window), recovering is slow (one
 * tier after staying comfortable for a long time); if it oscillates, the recovery wait grows.
 */

export interface QualityLevel {
  /** Render resolution divisor (1 = full). */
  renderScale: number;
  /** LOD scale ceiling (on top of the triangle/draw controller). */
  lodCap: number;
  /** Whether shadows are on. */
  shadows: boolean;
  /** Multiplier for the animated character cap. */
  actorScale: number;
}

export const QUALITY_LEVELS: readonly QualityLevel[] = [
  { renderScale: 1, lodCap: 1, shadows: true, actorScale: 1 },
  { renderScale: 1, lodCap: 0.8, shadows: true, actorScale: 1 },
  { renderScale: 1, lodCap: 0.65, shadows: false, actorScale: 0.75 },
  { renderScale: 1.25, lodCap: 0.5, shadows: false, actorScale: 0.5 },
  { renderScale: 1.5, lodCap: 0.35, shadows: false, actorScale: 0.25 },
];

export interface AdaptiveOptions {
  /** Fps below which the tier drops. */
  lowFps?: number;
  /** Fps above which it recovers. */
  highFps?: number;
  /** Measurement window (ms). */
  windowMs?: number;
  /** How long it must stay comfortable to recover (ms). */
  recoverMs?: number;
  /** Minimum time between tier changes (ms). */
  cooldownMs?: number;
  maxLevel?: number;
}

export class AdaptiveQuality {
  level = 0;
  private readonly o: Required<AdaptiveOptions>;
  private winMs = 0;
  private winFrames = 0;
  private calmMs = 0;
  private sinceChange = 1e9;
  private recoverWait: number;
  private lastDropAt = -1e9;
  private clock = 0;

  constructor(o: AdaptiveOptions = {}) {
    this.o = { lowFps: 40, highFps: 56, windowMs: 600, recoverMs: 8000, cooldownMs: 1500, maxLevel: QUALITY_LEVELS.length - 1, ...o };
    this.recoverWait = this.o.recoverMs;
  }

  get current(): QualityLevel {
    return QUALITY_LEVELS[Math.min(this.level, QUALITY_LEVELS.length - 1)]!;
  }

  /** One frame time (ms). Long pauses such as a backgrounded tab (>250 ms) are ignored. Returns the new tier or null. */
  push(dtMs: number): number | null {
    if (!(dtMs > 0) || dtMs > 250) {
      this.winMs = 0;
      this.winFrames = 0;
      this.calmMs = 0;
      return null;
    }
    this.clock += dtMs;
    this.sinceChange += dtMs;
    this.winMs += dtMs;
    this.winFrames++;
    if (this.winMs < this.o.windowMs) return null;
    const fps = (this.winFrames / this.winMs) * 1000;
    this.winMs = 0;
    this.winFrames = 0;
    if (fps < this.o.lowFps) {
      this.calmMs = 0;
      if (this.level < this.o.maxLevel && this.sinceChange >= this.o.cooldownMs) {
        // If it recovered and dropped again: make the next recovery wait longer.
        if (this.clock - this.lastDropAt < this.recoverWait * 2) this.recoverWait = Math.min(this.recoverWait * 2, 64_000);
        this.lastDropAt = this.clock;
        this.level++;
        this.sinceChange = 0;
        return this.level;
      }
      return null;
    }
    if (fps >= this.o.highFps && this.level > 0) {
      this.calmMs += this.o.windowMs;
      if (this.calmMs >= this.recoverWait && this.sinceChange >= this.o.cooldownMs) {
        this.calmMs = 0;
        this.level--;
        this.sinceChange = 0;
        return this.level;
      }
    } else this.calmMs = 0;
    return null;
  }
}
