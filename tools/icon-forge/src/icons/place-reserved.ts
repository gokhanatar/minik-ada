// Placement: RESERVED / reserved area (docs/35 §3.12)
import { clay, line, part, shiftRecipe } from "../grammar/motifs.ts";
import { capsule, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const sway = [{ t: 0, e: "inout" as const }, { t: 0.25, x: -1, e: "inout" as const }, { t: 0.75, x: 1, e: "inout" as const }, { t: 1 }];

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.place.reserved",
    concept: "place_reserved",
    label: "Ayrılmış alan",
    family: 3,
    core: true,
    coOccurs: [],
    source: "§3.12 RESERVED",
    state: "block",
    parts: [
      part("area", rbox({ w: 40, h: 10, r: 4 }).at(24, 38), line("signal.block", [8, 5])),
      part("rails", [capsule({ len: 30, t: 4 }).at(24, 14), capsule({ len: 30, t: 4 }).at(24, 24)], clay("clay"), { rep: "rail" }),
      part("stakes", [11, 24, 37].map((x) => capsule({ len: 22, t: 7, angle: 90 }).at(x, 18.5)), clay("clay", 3), { rep: "stake", gap: 1.5 }),
    ],
    anim: {
      kind: "loop",
      durMs: 2000,
      parts: [
        { part: "rails", keys: sway },
        { part: "stakes", keys: sway },
      ],
    },
  },
  0,
  -1.5,
);
