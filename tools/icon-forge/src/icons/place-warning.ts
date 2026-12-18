// Placement: WARNING / path narrowing (docs/35 §3.12)
import { clay, figur, part, shiftRecipe, sig } from "../grammar/motifs.ts";
import { rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const [body, head] = figur("", 24, 41, 0.8, clay("clay", 3));

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.place.warning",
    concept: "place_warning",
    label: "Uyarı (yol daralıyor)",
    family: 3,
    core: true,
    coOccurs: [],
    source: "§3.12 WARNING (yol daralıyor)",
    state: "warn",
    deviation: "Bloklar 20 x 20 yerine 11 x 30 duvar dilimi: figürle birlikte 40 birime sığsın.",
    parts: [
      part("left", rbox({ w: 11, h: 30, r: 4 }).at(9.5, 27), clay("clay")),
      part("right", rbox({ w: 11, h: 30, r: 4 }).at(38.5, 27), sig("warn")),
      body,
      head,
    ],
    anim: {
      kind: "loop",
      durMs: 1600,
      parts: [
        { part: "left", keys: [{ t: 0, e: "inout" }, { t: 0.35, x: 2, e: "inout" }, { t: 0.65, x: 2, e: "inout" }, { t: 1 }] },
        { part: "right", keys: [{ t: 0, e: "inout" }, { t: 0.35, x: -2, e: "inout" }, { t: 0.65, x: -2, e: "inout" }, { t: 1 }] },
        { part: "body", origin: [24, 41], keys: [{ t: 0, e: "inout" }, { t: 0.35, sx: 0.78, sy: 1.06, e: "inout" }, { t: 0.65, sx: 0.78, sy: 1.06, e: "inout" }, { t: 1 }] },
        { part: "head", origin: [24, 41], keys: [{ t: 0, e: "inout" }, { t: 0.35, y: -1, e: "inout" }, { t: 0.65, y: -1, e: "inout" }, { t: 1 }] },
      ],
    },
  },
  0,
  -4,
);
