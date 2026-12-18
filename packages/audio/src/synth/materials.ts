import type { Rand } from "../rng";
import { bp, env, hp, lp, noise, tone } from "./dsl";
import type { Layer } from "./recipe";

/**
 * Placement sounds by material (docs/34 §3.5). The 8 values of the content `material` field
 * + `toy`, the default for primitive parts. Each material has its own "toy" character:
 * wood tick-tock, stone thunk, metal ting, glass tink, fabric paf, clay thunk+echo, plant rustle,
 * paper pat.
 */

export const MATERIALS = ["wood", "stone", "metal", "fabric", "glass", "clay", "plant", "paper", "toy"] as const;
export type SoundMaterial = (typeof MATERIALS)[number];

export type MaterialAction = "pickup" | "place" | "snap";

export type SizeClass = "small" | "medium" | "large" | "building";

/** Size -> pitch (docs/34 §3.5): small +3, medium 0, large -3, building -5 semitones. */
export const SIZE_SEMITONES: Readonly<Record<SizeClass, number>> = { small: 3, medium: 0, large: -3, building: -5 };

export function asMaterial(x: unknown): SoundMaterial {
  return typeof x === "string" && (MATERIALS as readonly string[]).includes(x) ? (x as SoundMaterial) : "toy";
}

export function asSize(x: unknown): SizeClass {
  return x === "small" || x === "medium" || x === "large" || x === "building" ? x : "medium";
}

type Builder = (r: Rand) => Layer[];

/** Small timing jitter: the same variant is always identical, liveliness across variants. */
const j = (r: Rand, s = 0.008): number => Math.max(0, r.signed() * s);

const RECIPES: Record<SoundMaterial, Record<MaterialAction, Builder>> = {
  wood: {
    pickup: (r) => [
      tone("sine", 760, 0, env(0.003, 0.05, 0.4), { to: 700 }),
      tone("triangle", 1520, 0, env(0.003, 0.025, 0.1), { filter: lp(3000) }),
      noise("white", 0, env(0.003, 0.008, 0.12), bp(2600 + r.signed() * 200, 3)),
    ],
    place: (r) => {
      const t2 = 0.075 + j(r);
      return [
        tone("sine", 640, 0, env(0.003, 0.06, 0.36)),
        noise("white", 0, env(0.003, 0.01, 0.14), bp(2400, 3)),
        tone("sine", 430, t2, env(0.003, 0.09, 0.34), { to: 410 }),
        tone("triangle", 860, t2, env(0.003, 0.03, 0.08), { filter: lp(2000) }),
        noise("white", t2, env(0.003, 0.012, 0.1), bp(1500, 3)),
      ];
    },
    snap: () => [noise("white", 0, env(0.003, 0.012, 0.2), hp(2200)), tone("sine", 1250, 0, env(0.003, 0.02, 0.18))],
  },
  stone: {
    pickup: () => [
      tone("sine", 260, 0, env(0.003, 0.06, 0.42), { to: 240 }),
      noise("brown", 0, env(0.003, 0.03, 0.2), lp(700)),
      noise("white", 0, env(0.003, 0.008, 0.08), bp(1300, 4)),
    ],
    place: (r) => [
      tone("sine", 170, 0, env(0.003, 0.14, 0.46), { to: 135, glide: 0.1 }),
      tone("triangle", 340, 0, env(0.003, 0.05, 0.1), { filter: lp(900) }),
      noise("brown", 0, env(0.003, 0.07, 0.28), lp(500)),
      noise("white", 0, env(0.003, 0.01, 0.1), bp(1100, 3)),
      noise("pink", 0.02 + j(r), env(0.004, 0.05, 0.05), bp(2500, 1.5)),
    ],
    snap: () => [noise("white", 0, env(0.003, 0.01, 0.22), bp(1800, 6)), tone("sine", 950, 0, env(0.003, 0.015, 0.18))],
  },
  metal: {
    pickup: () => [tone("sine", 1450, 0, env(0.003, 0.35, 0.15), { fm: { ratio: 1.41, index: 1.2, decay: 0.08 } })],
    place: () => [
      tone("sine", 880, 0, env(0.003, 0.22, 0.24), { fm: { ratio: 2.76, index: 1.5, decay: 0.1 } }),
      tone("sine", 300, 0, env(0.003, 0.06, 0.24), { to: 260 }),
      noise("white", 0, env(0.003, 0.006, 0.06), bp(3000, 4)),
    ],
    snap: () => [tone("sine", 2100, 0, env(0.003, 0.04, 0.16), { fm: { ratio: 1.5, index: 2, decay: 0.02 } }), noise("white", 0, env(0.003, 0.008, 0.1), hp(3000))],
  },
  glass: {
    pickup: () => [tone("sine", 2100, 0, env(0.003, 0.28, 0.15)), tone("sine", 5670, 0, env(0.003, 0.1, 0.04))],
    place: () => [
      tone("sine", 1650, 0, env(0.004, 0.22, 0.18)),
      tone("sine", 4450, 0, env(0.003, 0.08, 0.05)),
      tone("sine", 300, 0, env(0.003, 0.04, 0.12)),
    ],
    snap: () => [tone("sine", 2600, 0, env(0.003, 0.03, 0.15)), noise("white", 0, env(0.003, 0.006, 0.06), bp(4200, 5))],
  },
  fabric: {
    pickup: () => [noise("pink", 0, env(0.012, 0.12, 0.32), lp(900, 0.7, 500)), tone("sine", 140, 0, env(0.01, 0.06, 0.1))],
    place: () => [noise("pink", 0, env(0.006, 0.1, 0.36), lp(1300, 0.7, 600)), tone("sine", 170, 0, env(0.005, 0.07, 0.25), { to: 120 })],
    // Socket snapping on fabric is silent; haptics only (docs/34 §3.5).
    snap: () => [],
  },
  clay: {
    pickup: () => [
      tone("sine", 340, 0, env(0.003, 0.08, 0.4), { to: 310 }),
      tone("triangle", 680, 0, env(0.003, 0.04, 0.1), { filter: lp(1400) }),
      noise("brown", 0, env(0.003, 0.02, 0.12), lp(800)),
    ],
    place: (r) => {
      const echo = 0.085 + j(r, 0.006);
      return [
        tone("sine", 250, 0, env(0.003, 0.11, 0.42), { to: 215 }),
        tone("triangle", 500, 0, env(0.003, 0.05, 0.1), { filter: lp(1100) }),
        noise("brown", 0, env(0.003, 0.03, 0.15), lp(700)),
        tone("sine", 250, echo, env(0.003, 0.08, 0.13), { to: 215 }),
      ];
    },
    snap: () => [tone("sine", 900, 0, env(0.003, 0.025, 0.22)), noise("white", 0, env(0.003, 0.008, 0.08), bp(1800, 3))],
  },
  plant: {
    pickup: (r) => [0, 0.03, 0.065].map((t, i) => noise("white", t + j(r, 0.006), env(0.005, 0.04, 0.12 - i * 0.02), bp(3200 + r.signed() * 400, 1.2))),
    place: (r) => [
      noise("white", 0, env(0.005, 0.045, 0.1), bp(3000 + r.signed() * 300, 1.2)),
      noise("white", 0.03 + j(r, 0.005), env(0.005, 0.04, 0.08), bp(3600, 1.2)),
      tone("sine", 210, 0.05, env(0.003, 0.06, 0.36), { to: 120 }),
      noise("brown", 0.05, env(0.003, 0.05, 0.2), lp(400)),
    ],
    snap: () => [],
  },
  paper: {
    pickup: () => [noise("white", 0, env(0.01, 0.08, 0.18), bp(3500, 1, 4500))],
    place: () => [noise("pink", 0, env(0.003, 0.04, 0.3), bp(1400, 1.5)), tone("sine", 220, 0, env(0.003, 0.035, 0.2), { to: 180 })],
    snap: () => [noise("white", 0, env(0.003, 0.012, 0.2), bp(3000, 4)), noise("white", 0.01, env(0.003, 0.008, 0.08), bp(5000, 3))],
  },
  toy: {
    pickup: () => [tone("sine", 520, 0, env(0.003, 0.06, 0.38), { to: 760, glide: 0.04 })],
    place: () => [tone("sine", 700, 0, env(0.003, 0.05, 0.34), { to: 520, glide: 0.03 }), noise("white", 0, env(0.003, 0.006, 0.08), bp(2500, 3))],
    snap: () => [tone("triangle", 1400, 0, env(0.003, 0.02, 0.2), { filter: lp(3500) }), tone("sine", 1050, 0.012, env(0.003, 0.025, 0.16))],
  },
};

export function materialLayers(material: SoundMaterial, action: MaterialAction, r: Rand): Layer[] {
  return RECIPES[material][action](r);
}
