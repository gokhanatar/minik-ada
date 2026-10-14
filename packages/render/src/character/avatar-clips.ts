import { RIG_VERSION, type Clip } from "@minik/character";

/**
 * Oyuncu karakterinin dünya eylem klipleri (docs/36, docs/23 §3.4). Üst beden bindirmesidir:
 * yürüyüş/boşta tabanının üstüne karışır, bacaklar yerinde kalır.
 */

/** Toplama vuruşu: iki kol başın üstünden öne iner (tek vuruş; döngüyle 3 kez oynatılır). */
export const CLIP_CHOP: Clip = {
  id: "anim.activity.chop_01",
  rigVersion: RIG_VERSION,
  kind: "clip",
  loop: "cycle",
  durationMs: 300,
  layer: "upper",
  mask: "upper",
  keys: [
    { t: 0, bones: { spine: [0, -6, 0], chest: [0, -4, 0], upperArm_S: [0, -150, -20], upperArm_D: [0, -150, 20], foreArm_S: [0, -30, 0], foreArm_D: [0, -30, 0], head: [0, -6, 0] } },
    { t: 110, ease: "in", bones: { spine: [0, 22, 0], chest: [0, 12, 0], upperArm_S: [0, -55, -6], upperArm_D: [0, -55, 6], foreArm_S: [0, -12, 0], foreArm_D: [0, -12, 0], head: [0, 8, 0] } },
    { t: 300, ease: "inOut", bones: { spine: [0, -6, 0], chest: [0, -4, 0], upperArm_S: [0, -150, -20], upperArm_D: [0, -150, 20], foreArm_S: [0, -30, 0], foreArm_D: [0, -30, 0], head: [0, -6, 0] } },
  ],
};

/** Vuruşun yere değdiği an (klip içi ms): malzeme bu anda kopar. */
export const CHOP_HIT_MS = 110;
