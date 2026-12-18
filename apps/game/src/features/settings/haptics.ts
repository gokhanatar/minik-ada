import { Capacitor } from "@capacitor/core";
import { HapticsPlayer, NativeHaptics, WebVibrateHaptics, type HapticLevel, type HapticPattern } from "@minik/platform";

/**
 * Haptics setting -> platform haptics port (docs/19 §3.10). In the save, `haptics` 0 is off, 1 light
 * (only confirm/pick up/drop/invalid), 2 normal. The level is read from the save on every play: the setting applies immediately.
 */
export function hapticLevel(n: number): HapticLevel {
  return n <= 0 ? "off" : n === 1 ? "light" : "full";
}

let player: HapticsPlayer | null = null;

function gameHaptics(): HapticsPlayer {
  player ??= new HapticsPlayer(Capacitor.isNativePlatform() ? new NativeHaptics() : new WebVibrateHaptics());
  return player;
}

/** Placement controller haptics: tick = selection (silent at light), pick up/drop = core event. */
export const PLACEMENT_PATTERNS: Record<string, HapticPattern> = { tick: ["select"], place: ["medium"] };

export function playHaptic(kind: string, level: number, h: Pick<HapticsPlayer, "setLevel" | "play"> = gameHaptics()): Promise<boolean> {
  h.setLevel(hapticLevel(level));
  return h.play(PLACEMENT_PATTERNS[kind] ?? ["light"], { essential: kind !== "tick" });
}
