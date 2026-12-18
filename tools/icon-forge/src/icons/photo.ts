// Camera / photo mode (docs/35 §3.14 #5)
import { clay, flat, paper, part, shiftRecipe } from "../grammar/motifs.ts";
import { disc, rbox, ring } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.hud.photo",
    concept: "photo",
    label: "Kamera / foto",
    family: 2,
    core: true,
    coOccurs: ["icon.nav.build", "icon.nav.me", "icon.nav.book", "icon.nav.world"],
    source: "§3.14 #5",
    parts: [
      part("shutter", rbox({ w: 10, h: 6, r: 2 }).at(14, 12), clay("sky", 3)),
      part("body", rbox({ w: 38, h: 28, r: 8 }).at(24, 27), clay("sky"), { gap: 1.5 }),
      part("ring", ring({ d: 20 }).at(24, 27.5), paper, { gap: 1.5 }),
      part("lens", disc({ d: 9 }).at(24, 27.5), flat("ui.ink")),
    ],
    anim: {
      kind: "act",
      durMs: 420,
      parts: [
        { part: "lens", origin: [24, 27.5], keys: [{ t: 0, e: "in" }, { t: 0.35, s: 0.6, e: "back" }, { t: 1 }] },
        { part: "shutter", keys: [{ t: 0, e: "in" }, { t: 0.25, y: 2 }, { t: 0.6, e: "out" }, { t: 1 }] },
        { part: "body", origin: [24, 41], keys: [{ t: 0 }, { t: 0.3, sy: 0.96, e: "back" }, { t: 0.7 }, { t: 1 }] },
      ],
    },
  },
  0.5,
  -2.5,
);
