// Delete (docs/35 §3.14 #22)
import { clay, kblokShape, part, shiftRecipe } from "../grammar/motifs.ts";
import { wave } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.act.delete",
    concept: "delete",
    label: "Sil",
    family: 2,
    core: true,
    coOccurs: ["icon.edit.move", "icon.edit.rotate", "icon.edit.duplicate", "icon.act.stash"],
    source: "§3.14 #22",
    parts: [
      part("dust", wave({ len: 30, amp: 2, periods: 1.5 }).at(24, 40), clay("pebble")),
      part("a", kblokShape(15, 18).rot(-14), clay("clay"), { rep: "piece", gap: 1.5 }),
      part("b", kblokShape(32, 15).rot(12), clay("clay"), { rep: "piece", gap: 1.5 }),
      part("c", kblokShape(24, 29).rot(5), clay("clay"), { rep: "piece", gap: 1.5 }),
    ],
    anim: {
      kind: "act",
      durMs: 560,
      parts: [
        { part: "a", origin: [15, 18], keys: [{ t: 0, e: "out" }, { t: 0.55, x: -5, y: -4, r: -30, s: 0.4, o: 0 }, { t: 0.7, o: 0, s: 0.4 }, { t: 1, e: "out" }] },
        { part: "b", origin: [32, 15], keys: [{ t: 0, e: "out" }, { t: 0.55, x: 5, y: -5, r: 30, s: 0.4, o: 0 }, { t: 0.7, o: 0, s: 0.4 }, { t: 1 }] },
        { part: "c", origin: [24, 29], keys: [{ t: 0, e: "out" }, { t: 0.55, y: 5, r: 15, s: 0.4, o: 0 }, { t: 0.7, o: 0, s: 0.4 }, { t: 1 }] },
        { part: "dust", origin: [24, 40], keys: [{ t: 0, e: "out" }, { t: 0.5, sx: 1.25, o: 0.4 }, { t: 1 }] },
      ],
    },
  },
  0,
  -1.5,
);
