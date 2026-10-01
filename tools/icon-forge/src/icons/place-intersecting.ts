// Yerleştirme: INTERSECTING / katı çakışma (docs/35 §3.12)
import { blok, clay, part, sig } from "../grammar/motifs.ts";
import { seg } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.place.intersecting",
  concept: "place_intersecting",
  label: "Katı çakışma",
  family: 3,
  core: true,
  coOccurs: [],
  source: "§3.12 INTERSECTING",
  state: "block",
  parts: [
    part("bang", [seg([24, 6], [24, 10.5]), seg([15.5, 8], [18, 11.5]), seg([32.5, 8], [30, 11.5])], { style: "flat", color: "signal.block" }, { rep: "bang" }),
    blok("left", 14.5, 27, clay("clay")),
    blok("right", 33.5, 27, sig("block"), { gap: 2 }),
  ],
  anim: {
    kind: "loop",
    durMs: 1400,
    parts: [
      { part: "left", origin: [4.5, 27], keys: [{ t: 0, e: "out" }, { t: 0.3, x: -3, e: "in" }, { t: 0.5, sx: 0.85, e: "back" }, { t: 0.7 }, { t: 1 }] },
      { part: "right", origin: [43.5, 27], keys: [{ t: 0, e: "out" }, { t: 0.3, x: 3, e: "in" }, { t: 0.5, sx: 0.85, e: "back" }, { t: 0.7 }, { t: 1 }] },
      { part: "bang", origin: [24, 12], keys: [{ t: 0 }, { t: 0.25, o: 0, s: 0.6 }, { t: 0.5, o: 0, s: 0.6, e: "back" }, { t: 0.65 }, { t: 1 }] },
    ],
  },
};
