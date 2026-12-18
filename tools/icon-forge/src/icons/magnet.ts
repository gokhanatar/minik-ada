// Magnet / snap (docs/35 §3.14 #65)
import { clay, kblok, part, shiftRecipe } from "../grammar/motifs.ts";
import { arc, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.edit.magnet",
    concept: "magnet",
    label: "Mıknatıs (snap)",
    family: 2,
    core: true,
    coOccurs: [],
    source: "§3.14 #65",
    deviation: "Küçük blok çakıl tonunda (metal): ikon 2 ton ailesinde kalsın.",
    parts: [
      part("shoe", arc({ r: 12, a0: 180, a1: 360, t: 8 }).at(24, 20), clay("coral")),
      part("tips", [rbox({ w: 8, h: 7, r: 2 }).at(12, 26.5), rbox({ w: 8, h: 7, r: 2 }).at(36, 26.5)], clay("pebble"), { gap: 1.5, rep: "tips" }),
      kblok("blk", 24, 37.5, clay("pebble")),
    ],
    anim: {
      kind: "act",
      durMs: 480,
      parts: [
        { part: "blk", keys: [{ t: 0, e: "in" }, { t: 0.35, y: -6.5, e: "out" }, { t: 0.45, y: -6, sy: 0.92 }, { t: 0.75, y: -6.5, e: "inout" }, { t: 1 }] },
      ],
    },
  },
  0,
  0.5,
);
