// Grupla (docs/35 §3.14 #44)
import { clay, kblok, line, part } from "../grammar/motifs.ts";
import { disc, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.edit.group",
  concept: "group",
  label: "Grupla",
  family: 2,
  core: false,
  coOccurs: [],
  source: "§3.14 #44",
  parts: [
    part("frame", rbox({ w: 38, h: 32, r: 8 }).at(24, 24), line("ui.ink_soft", [7, 5])),
    kblok("a", 16, 29, clay("clay"), { rep: "kb" }),
    kblok("b", 32, 29, clay("clay"), { rep: "kb" }),
    part("c", disc({ d: 12 }).at(24, 15.5), clay("coral")),
  ],
  anim: {
    kind: "act",
    durMs: 520,
    parts: [
      { part: "frame", origin: [24, 24], keys: [{ t: 0 }, { t: 0.15, s: 1.12, o: 0.3, e: "back" }, { t: 0.75 }, { t: 1 }] },
      { part: "a", keys: [{ t: 0 }, { t: 0.15, x: -5, y: 3, e: "back" }, { t: 0.7 }, { t: 1 }] },
      { part: "b", keys: [{ t: 0 }, { t: 0.15, x: 5, y: 3, e: "back" }, { t: 0.7 }, { t: 1 }] },
      { part: "c", keys: [{ t: 0 }, { t: 0.15, y: -5, e: "back" }, { t: 0.7 }, { t: 1 }] },
    ],
  },
};
