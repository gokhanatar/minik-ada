// Color / paint (docs/35 §3.14 #54)
import { clay, part, shiftRecipe } from "../grammar/motifs.ts";
import { disc, drop } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.edit.color",
    concept: "color",
    label: "Renk / boya",
    family: 2,
    core: true,
    coOccurs: ["icon.edit.move", "icon.edit.rotate", "icon.edit.duplicate"],
    source: "§3.14 #54",
    maxFamilies: 4,
    deviation: "Kavram renk paletidir: 4 ton ailesi (mercan + nane/bal/gök) reçetenin kendisinden gelir; 2 aile sınırına istisna.",
    parts: [
      part("drop", drop({ h: 29, w: 21 }).at(24, 18.5), clay("coral")),
      part("d1", disc({ d: 9 }).at(12, 39.5), clay("mint"), { rep: "dot" }),
      part("d2", disc({ d: 9 }).at(24, 39.5), clay("honey"), { rep: "dot" }),
      part("d3", disc({ d: 9 }).at(36, 39.5), clay("sky"), { rep: "dot" }),
    ],
    anim: {
      kind: "act",
      durMs: 600,
      parts: [
        { part: "drop", origin: [24, 33], keys: [{ t: 0, e: "in" }, { t: 0.3, y: 3, sy: 0.88, sx: 1.08, e: "back" }, { t: 0.6 }, { t: 1 }] },
        { part: "d1", origin: [12, 39.5], keys: [{ t: 0 }, { t: 0.3, e: "out" }, { t: 0.45, s: 1.3 }, { t: 0.6 }, { t: 1 }] },
        { part: "d2", origin: [24, 39.5], keys: [{ t: 0 }, { t: 0.45, e: "out" }, { t: 0.6, s: 1.3 }, { t: 0.75 }, { t: 1 }] },
        { part: "d3", origin: [36, 39.5], keys: [{ t: 0 }, { t: 0.6, e: "out" }, { t: 0.75, s: 1.3 }, { t: 0.9 }, { t: 1 }] },
      ],
    },
  },
  0,
  -0.5,
);
