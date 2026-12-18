// Placement: OCCUPIED / cell occupied (docs/35 §3.12)
import { clay, part, shiftRecipe, sig } from "../grammar/motifs.ts";
import { rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.place.occupied",
    concept: "place_occupied",
    label: "Dolu",
    family: 3,
    core: true,
    coOccurs: [],
    source: "§3.12 OCCUPIED",
    state: "block",
    deviation: "Bloklar 20 yerine 16 birim: zemin karesi + iki blok dikeyde sığsın.",
    parts: [
      part("cell", rbox({ w: 32, h: 7, r: 2 }).at(24, 40.5), clay("clay", 3)),
      part("base", rbox({ w: 16, h: 16, r: 4 }).at(22, 28.5), clay("clay"), { gap: 1.5 }),
      part("ghost", rbox({ w: 16, h: 16, r: 4 }).at(27, 12), sig("block")),
    ],
    anim: {
      kind: "loop",
      durMs: 1400,
      parts: [
        { part: "ghost", origin: [27, 20], keys: [{ t: 0, e: "in" }, { t: 0.3, y: 0.5, sy: 0.9, e: "out" }, { t: 0.55, y: -3, e: "inout" }, { t: 1 }] },
        { part: "base", origin: [22, 36.5], keys: [{ t: 0 }, { t: 0.3, sy: 0.95, e: "out" }, { t: 0.45 }, { t: 1 }] },
      ],
    },
  },
  -0.5,
  0,
);
