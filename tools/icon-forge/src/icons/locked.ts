// Locked (docs/35 §3.14 #246)
import { clay, flat, part, shiftRecipe } from "../grammar/motifs.ts";
import { arc, disc, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.st.locked",
    concept: "locked",
    label: "Kilitli",
    family: 3,
    core: true,
    coOccurs: ["icon.st.new", "icon.st.missing"],
    source: "§3.14 #246",
    parts: [
      part("ghost", rbox({ w: 22, h: 22, r: 4 }).at(16, 17), clay("pebble", 1)),
      part("shackle", arc({ r: 7.5, a0: 180, a1: 360 }).at(28, 23), clay("pebble", 2), { gap: 1.5 }),
      part("body", rbox({ w: 26, h: 19, r: 4 }).at(28, 33.5), clay("honey"), { gap: 1.5 }),
      part("hole", disc({ d: 6 }).at(28, 33), flat("ui.ink")),
    ],
    anim: {
      kind: "loop",
      durMs: 1600,
      parts: [
        { part: "body", origin: [28, 24], keys: [{ t: 0 }, { t: 0.1, e: "inout" }, { t: 0.2, r: -8, e: "inout" }, { t: 0.32, r: 6, e: "inout" }, { t: 0.42 }, { t: 1 }] },
        { part: "hole", origin: [28, 24], keys: [{ t: 0 }, { t: 0.1, e: "inout" }, { t: 0.2, r: -8, e: "inout" }, { t: 0.32, r: 6, e: "inout" }, { t: 0.42 }, { t: 1 }] },
        { part: "shackle", origin: [28, 24], keys: [{ t: 0 }, { t: 0.1, e: "inout" }, { t: 0.2, r: -8, e: "inout" }, { t: 0.32, r: 6, e: "inout" }, { t: 0.42 }, { t: 1 }] },
      ],
    },
  },
  1.5,
  -1,
);
