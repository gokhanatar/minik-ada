// Me / character (docs/35 §3.14 #2)
import { clay, part, shiftRecipe } from "../grammar/motifs.ts";
import { capsule, disc, dome } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.nav.me",
    concept: "me",
    label: "Ben (karakter)",
    family: 2,
    core: true,
    coOccurs: ["icon.nav.build", "icon.nav.book", "icon.nav.world", "icon.hud.photo"],
    source: "§3.14 #2",
    deviation: "Kol statik karede kalkık (el sallıyor): figür siluetinin ev/ada siluetinden ayrışması için (Q2); act animasyonu kolu sallar.",
    parts: [
      part("arm", capsule({ len: 14, t: 6, angle: 90 }).at(32, 36).rot(-140, 32, 32), clay("coral", 3)),
      part("body", dome({ d: 30, cut: 0.55 }).at(24, 35.75), clay("coral"), { gap: 1.5 }),
      part("head", disc({ d: 18 }).at(24, 17), clay("clay", 1), { gap: 1.5 }),
      part("hair", dome({ d: 20, cut: 0.42 }).at(24, 12), clay("clay", 3)),
    ],
    anim: {
      kind: "act",
      durMs: 600,
      parts: [
        {
          part: "arm",
          origin: [32, 32],
          keys: [{ t: 0, e: "inout" }, { t: 0.2, r: -25, e: "inout" }, { t: 0.4, r: 10, e: "inout" }, { t: 0.6, r: -25, e: "inout" }, { t: 0.8, r: 5, e: "inout" }, { t: 1 }],
        },
      ],
    },
  },
  0,
  -3.5,
);
