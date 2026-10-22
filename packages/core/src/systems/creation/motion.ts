/**
 * Canlandır davranışları (docs/14 §3.9). Davranış kimliği `beh.motion.<tür>_01`; hız ve genlik
 * parametreleri 1..3 (yavaş / orta / hızlı, küçük / orta / büyük). Hareket oyun saatinden türer,
 * kayda girmez; tetik `always` (hep) ya da `tap` (adada dokununca). Animasyon matematiği render'dadır.
 */

export const MOTION_KINDS = ["spin", "sway", "bounce", "blink", "toggle"] as const;
export type MotionKind = (typeof MOTION_KINDS)[number];

export const MOTION_ID: Readonly<Record<MotionKind, string>> = {
  spin: "beh.motion.spin_01",
  sway: "beh.motion.sway_01",
  bounce: "beh.motion.bounce_01",
  blink: "beh.motion.blink_01",
  toggle: "beh.motion.toggle_01",
};

/** `toggle` yalnızca dokununca; diğerleri hep. */
export const MOTION_TRIGGER: Readonly<Record<MotionKind, "always" | "tap">> = { spin: "always", sway: "always", bounce: "always", blink: "always", toggle: "tap" };

export const MOTION_PARAM = { min: 1, max: 3, def: 2 } as const;

export function motionKindOf(id: string): MotionKind | null {
  for (const k of MOTION_KINDS) if (MOTION_ID[k] === id) return k;
  return null;
}

export interface FlatMotion {
  kind: MotionKind;
  trigger: "always" | "tap";
  /** 1..3 */
  speed: number;
  /** 1..3 */
  amp: number;
}

const clampParam = (v: number | undefined): number => Math.min(MOTION_PARAM.max, Math.max(MOTION_PARAM.min, Math.trunc(v ?? MOTION_PARAM.def)));

export function flatMotion(id: string, trigger: "always" | "tap", params: Readonly<Record<string, number>>): FlatMotion | null {
  const kind = motionKindOf(id);
  if (!kind) return null;
  return { kind, trigger, speed: clampParam(params["speed"]), amp: clampParam(params["amp"]) };
}
