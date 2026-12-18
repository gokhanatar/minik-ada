// Placement: OUTSIDE_ISLAND / off the island (docs/35 §3.12)
import { ada, flat, kblok, part, shiftRecipe, sig } from "../grammar/motifs.ts";
import { wave } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const [soil, grass] = ada("", 16, 24, 24);

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.place.outside",
    concept: "place_outside_island",
    label: "Ada dışı",
    family: 3,
    core: true,
    coOccurs: [],
    source: "§3.12 OUTSIDE_ISLAND",
    state: "block",
    parts: [
      soil,
      grass,
      kblok("blk", 36, 16, sig("block")),
      part("mist", [wave({ len: 16, amp: 1.5, periods: 1.5 }).at(34, 30.5), wave({ len: 14, amp: 1.5, periods: 1.5 }).at(30, 38)], flat("ui.ink_soft"), { rep: "mist", gap: 1.5 }),
    ],
    anim: {
      kind: "loop",
      durMs: 1800,
      parts: [
        { part: "blk", keys: [{ t: 0, e: "inout" }, { t: 0.3, x: -5, e: "inout" }, { t: 0.55, x: -5 }, { t: 0.8, e: "back" }, { t: 1 }] },
        { part: "mist", keys: [{ t: 0, e: "inout" }, { t: 0.5, x: 2, e: "inout" }, { t: 1 }] },
      ],
    },
  },
  0,
  -2,
);
