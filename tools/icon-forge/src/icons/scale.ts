// Scale (docs/35 §3.14 #41)
import { accent, clay, kblok, line, part, shiftRecipe } from "../grammar/motifs.ts";
import { arrow, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.edit.scale",
    concept: "scale",
    label: "Ölçekle",
    family: 2,
    core: false,
    coOccurs: ["icon.edit.move", "icon.edit.rotate", "icon.edit.duplicate"],
    source: "§3.14 #41",
    parts: [
      part("outline", rbox({ w: 30, h: 30, r: 8 }).at(23, 25), line("clay.2")),
      kblok("blk", 14, 34, clay("clay")),
      part("arrow", arrow({ len: 22, head: 10, angle: -45, both: true }).at(29, 19), accent, { gap: 1.5 }),
    ],
    anim: {
      kind: "act",
      durMs: 560,
      parts: [{ part: "blk", origin: [8, 40], keys: [{ t: 0, e: "back" }, { t: 0.5, s: 2.5 }, { t: 0.7, s: 2.5, e: "inout" }, { t: 1 }] }],
    },
  },
  2,
  -2,
);
