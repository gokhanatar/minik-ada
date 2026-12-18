// Drop to ground (docs/35 §3.14 #81)
import { accent, blok, clay, iz, part, shiftRecipe } from "../grammar/motifs.ts";
import { arrow, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.fix.drop",
    concept: "fix_drop",
    label: "Yere indir",
    family: 2,
    core: true,
    coOccurs: ["icon.fix.support", "icon.place.floating", "icon.place.unsupported"],
    source: "§3.14 #81",
    parts: [
      part("ground", rbox({ w: 38, h: 5, r: 2 }).at(24, 41.5), clay("clay", 3)),
      blok("blk", 17, 15, clay("clay")),
      part("arrow", arrow({ len: 22, head: 12, angle: 90 }).at(37, 22), accent),
      part("trail", iz(17, 28.5, 2, 4), { style: "flat", color: "ui.ink_soft" }, { rep: "iz", minSize: 32 }),
    ],
    anim: {
      kind: "act",
      durMs: 600,
      parts: [
        { part: "blk", origin: [17, 39], keys: [{ t: 0, e: "in" }, { t: 0.45, y: 14 }, { t: 0.55, y: 14, sy: 0.88, sx: 1.08, e: "back" }, { t: 0.75, y: 14 }, { t: 0.85, y: 14, o: 0 }, { t: 0.9, o: 0 }, { t: 1 }] },
        { part: "trail", keys: [{ t: 0 }, { t: 0.2, o: 0 }, { t: 0.9, o: 0 }, { t: 1 }] },
        { part: "arrow", keys: [{ t: 0, e: "inout" }, { t: 0.4, y: 4 }, { t: 1 }] },
      ],
    },
  },
  1,
  0,
);
