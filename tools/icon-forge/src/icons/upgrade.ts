// Upgrade (building) (docs/35 §3.14 #195)
import { accent, clay, ev, part, shiftRecipe } from "../grammar/motifs.ts";
import { arrow, rbox, wedge } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const [wall, roof, door] = ev("", 18, 34, 0.6);

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.prog.upgrade",
    concept: "upgrade",
    label: "Yükselt (bina)",
    family: 2,
    core: true,
    coOccurs: [],
    source: "§3.14 #195",
    parts: [
      part("ghost", [rbox({ w: 22, h: 26, r: 4 }).at(26, 31), wedge({ base: 30, h: 13, r: 4 }).at(26, 14)], clay("clay", 1)),
      wall,
      roof,
      door,
      part("arrow", arrow({ len: 22, head: 12, angle: -90 }).at(39.5, 17), accent),
    ],
    anim: {
      kind: "act",
      durMs: 600,
      parts: [
        { part: "wall", origin: [18, 39.4], keys: [{ t: 0, e: "back" }, { t: 0.55, s: 1.45 }, { t: 0.8, s: 1.45, o: 0 }, { t: 0.85, o: 0 }, { t: 1, e: "out" }] },
        { part: "roof", origin: [18, 39.4], keys: [{ t: 0, e: "back" }, { t: 0.55, s: 1.45 }, { t: 0.8, s: 1.45, o: 0 }, { t: 0.85, o: 0 }, { t: 1, e: "out" }] },
        { part: "door", origin: [18, 39.4], keys: [{ t: 0, e: "back" }, { t: 0.55, s: 1.45 }, { t: 0.8, s: 1.45, o: 0 }, { t: 0.85, o: 0 }, { t: 1, e: "out" }] },
        { part: "arrow", keys: [{ t: 0, e: "inout" }, { t: 0.4, y: -4 }, { t: 1 }] },
      ],
    },
  },
  -3,
  -3,
);
