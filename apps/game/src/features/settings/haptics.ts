import { Capacitor } from "@capacitor/core";
import { HapticsPlayer, NativeHaptics, WebVibrateHaptics, type HapticLevel, type HapticPattern } from "@minik/platform";

/**
 * Titreşim ayarı -> platform haptics portu (docs/19 §3.10). Kayıtta `haptics` 0 kapalı, 1 hafif
 * (yalnızca onay/al/bırak/geçersiz), 2 normal. Seviye her çalmada kayıttan okunur: ayar anında uygulanır.
 */
export function hapticLevel(n: number): HapticLevel {
  return n <= 0 ? "off" : n === 1 ? "light" : "full";
}

let player: HapticsPlayer | null = null;

function gameHaptics(): HapticsPlayer {
  player ??= new HapticsPlayer(Capacitor.isNativePlatform() ? new NativeHaptics() : new WebVibrateHaptics());
  return player;
}

/** Yerleştirme denetleyicisinin titreşimleri: tık = seçim (hafifte susar), al/bırak = temel olay. */
export const PLACEMENT_PATTERNS: Record<string, HapticPattern> = { tick: ["select"], place: ["medium"] };

export function playHaptic(kind: string, level: number, h: Pick<HapticsPlayer, "setLevel" | "play"> = gameHaptics()): Promise<boolean> {
  h.setLevel(hapticLevel(level));
  return h.play(PLACEMENT_PATTERNS[kind] ?? ["light"], { essential: kind !== "tick" });
}
