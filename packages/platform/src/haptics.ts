/**
 * Haptic language (docs/19 §3.10): pattern = impulse sequence `[kind, wait ms, kind, ...]`; no custom
 * waveforms. Haptics are never the only carrier of any information: on an unsupported device, with the
 * setting off, or on error, they are silently skipped. Global rate limit 20 impulses/s, selection ticks
 * 12/s; requests above that are dropped.
 *
 * Backends: web `navigator.vibrate` (a duration array in a single call), native Capacitor Haptics
 * (`capacitor/native-haptics.ts`; iOS impact/notification/selection, Android equivalent durations).
 */

export type HapticPulse = "light" | "medium" | "heavy" | "select" | "success" | "warning" | "error";
export type HapticPattern = readonly (HapticPulse | number)[];
/** User setting (docs/19 §3.10): light = only confirm, pick up, drop, invalid. */
export type HapticLevel = "off" | "light" | "full";

export interface HapticsBackend {
  isAvailable(): boolean;
  /** Plays the pattern; the backend applies the waits. May throw (the error is swallowed). */
  play(pattern: HapticPattern): Promise<void>;
}

export interface Haptics {
  isAvailable(): boolean;
  setLevel(level: HapticLevel): void;
  /** `essential`: event that still plays with the "light" setting (confirm, pick up, drop, invalid). */
  play(pattern: HapticPattern, opts?: { essential?: boolean }): Promise<boolean>;
}

export const HAPTIC_RATE_TOTAL = 20;
export const HAPTIC_RATE_TICK = 12;
const PULSES: ReadonlySet<string> = new Set(["light", "medium", "heavy", "select", "success", "warning", "error"]);

/** Whether a pattern is valid: starts and ends with an impulse, impulses and waits alternate, waits are 0..1000 ms. */
export function isValidPattern(p: HapticPattern): boolean {
  if (p.length === 0 || p.length % 2 === 0) return false;
  return p.every((x, i) => (i % 2 === 0 ? typeof x === "string" && PULSES.has(x) : typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 1000));
}

export function pulsesOf(p: HapticPattern): HapticPulse[] {
  return p.filter((x): x is HapticPulse => typeof x === "string");
}

/** Android/web equivalent durations (ms). Notification kinds expand to a short double impulse. */
const DURATION: Record<HapticPulse, number> = { select: 6, light: 12, medium: 22, heavy: 40, success: 18, warning: 26, error: 34 };
const NOTIFY_SPLIT: Partial<Record<HapticPulse, readonly [number, number, number]>> = {
  success: [14, 60, 22],
  warning: [24, 90, 24],
  error: [30, 60, 30],
};

/** Converts a pattern to a `navigator.vibrate` duration array: [vibrate, silence, vibrate, ...]. */
export function toVibration(p: HapticPattern): number[] {
  const out: number[] = [];
  for (let i = 0; i < p.length; i++) {
    const x = p[i];
    if (typeof x === "number") {
      out.push(x);
      continue;
    }
    if (x === undefined) continue;
    const split = NOTIFY_SPLIT[x];
    if (split) out.push(...split);
    else out.push(DURATION[x]);
  }
  return out;
}

interface VibrateNavigator {
  vibrate?: (pattern: number | number[]) => boolean;
}

export class WebVibrateHaptics implements HapticsBackend {
  constructor(private readonly nav: VibrateNavigator = (globalThis as { navigator?: VibrateNavigator }).navigator ?? {}) {}

  isAvailable(): boolean {
    return typeof this.nav.vibrate === "function";
  }

  async play(pattern: HapticPattern): Promise<void> {
    if (typeof this.nav.vibrate !== "function") return;
    this.nav.vibrate(toVibration(pattern));
  }
}

/** Test/development fake. */
export class FakeHaptics implements HapticsBackend {
  readonly played: HapticPattern[] = [];
  constructor(private available = true) {}

  isAvailable(): boolean {
    return this.available;
  }

  async play(pattern: HapticPattern): Promise<void> {
    this.played.push(pattern);
  }
}

/**
 * Settings, rate limit and error-swallowing layer. The clock is passed in (deterministic in tests);
 * impulse times from the last 1 s are kept in a sliding window.
 */
export class HapticsPlayer implements Haptics {
  private level: HapticLevel = "full";
  private readonly recent: number[] = [];
  private readonly recentTicks: number[] = [];

  constructor(
    private readonly backend: HapticsBackend,
    private readonly now: () => number = () => Date.now(),
  ) {}

  isAvailable(): boolean {
    return this.backend.isAvailable();
  }

  setLevel(level: HapticLevel): void {
    this.level = level;
  }

  async play(pattern: HapticPattern, opts: { essential?: boolean } = {}): Promise<boolean> {
    if (this.level === "off" || (this.level === "light" && !opts.essential)) return false;
    if (!isValidPattern(pattern) || !this.backend.isAvailable()) return false;
    const t = this.now();
    prune(this.recent, t);
    prune(this.recentTicks, t);
    const pulses = pulsesOf(pattern);
    const ticks = pulses.filter((p) => p === "select").length;
    if (this.recent.length + pulses.length > HAPTIC_RATE_TOTAL) return false;
    if (ticks > 0 && this.recentTicks.length + ticks > HAPTIC_RATE_TICK) return false;
    for (let i = 0; i < pulses.length; i++) this.recent.push(t);
    for (let i = 0; i < ticks; i++) this.recentTicks.push(t);
    try {
      await this.backend.play(pattern);
      return true;
    } catch {
      return false;
    }
  }
}

function prune(times: number[], now: number): void {
  while (times.length > 0 && now - (times[0] ?? 0) >= 1000) times.shift();
}
