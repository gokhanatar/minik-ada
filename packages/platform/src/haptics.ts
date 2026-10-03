/**
 * Titreşim dili (docs/19 §3.10): desen = darbe dizisi `[tür, bekleme ms, tür, ...]`; özel dalga biçimi
 * yok. Titreşim hiçbir bilginin tek taşıyıcısı değildir: desteklenmeyen cihazda, kapalı ayarda ya da
 * hata olursa sessizce atlanır. Genel hız sınırı 20 darbe/sn, seçim tıkı 12/sn; aşan istekler atılır.
 *
 * Arka uçlar: web `navigator.vibrate` (tek çağrıda süre dizisi), yerel Capacitor Haptics
 * (`capacitor/native-haptics.ts`; iOS darbe/bildirim/seçim, Android eşdeğer süreler).
 */

export type HapticPulse = "light" | "medium" | "heavy" | "select" | "success" | "warning" | "error";
export type HapticPattern = readonly (HapticPulse | number)[];
/** Kullanıcı ayarı (docs/19 §3.10): hafif = yalnızca onay, al, bırak, geçersiz. */
export type HapticLevel = "off" | "light" | "full";

export interface HapticsBackend {
  isAvailable(): boolean;
  /** Deseni çalar; bekleme sürelerini arka uç uygular. Hata fırlatabilir (yutulur). */
  play(pattern: HapticPattern): Promise<void>;
}

export interface Haptics {
  isAvailable(): boolean;
  setLevel(level: HapticLevel): void;
  /** `essential`: "hafif" ayarda da çalan olay (onay, al, bırak, geçersiz). */
  play(pattern: HapticPattern, opts?: { essential?: boolean }): Promise<boolean>;
}

export const HAPTIC_RATE_TOTAL = 20;
export const HAPTIC_RATE_TICK = 12;
const PULSES: ReadonlySet<string> = new Set(["light", "medium", "heavy", "select", "success", "warning", "error"]);

/** Desen geçerli mi: darbeyle başlar ve biter, darbe ile bekleme sırayla gelir, bekleme 0..1000 ms. */
export function isValidPattern(p: HapticPattern): boolean {
  if (p.length === 0 || p.length % 2 === 0) return false;
  return p.every((x, i) => (i % 2 === 0 ? typeof x === "string" && PULSES.has(x) : typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 1000));
}

export function pulsesOf(p: HapticPattern): HapticPulse[] {
  return p.filter((x): x is HapticPulse => typeof x === "string");
}

/** Android/web eşdeğer süreleri (ms). Bildirim türleri kısa çift darbe olarak açılır. */
const DURATION: Record<HapticPulse, number> = { select: 6, light: 12, medium: 22, heavy: 40, success: 18, warning: 26, error: 34 };
const NOTIFY_SPLIT: Partial<Record<HapticPulse, readonly [number, number, number]>> = {
  success: [14, 60, 22],
  warning: [24, 90, 24],
  error: [30, 60, 30],
};

/** Deseni `navigator.vibrate` süre dizisine çevirir: [titreşim, sessizlik, titreşim, ...]. */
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

/** Test/geliştirme sahtesi. */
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
 * Ayar, hız sınırı ve hata yutma katmanı. Saat dışarıdan verilir (testte belirleyici); son 1 sn'deki
 * darbe zamanları kayan pencerede tutulur.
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
