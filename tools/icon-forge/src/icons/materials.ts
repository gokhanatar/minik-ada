// Materials badge (docs/35 §3.14 #182 Materials)
import { clay, part, shiftRecipe } from "../grammar/motifs.ts";
import { capsule, disc, leaf, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const hop = (d: number) => [{ t: 0 }, { t: d, e: "out" as const }, { t: d + 0.18, y: -4, e: "in" as const }, { t: d + 0.36 }, { t: 1 }];

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.cat.materials",
    concept: "materials",
    label: "Malzeme",
    family: 2,
    core: true,
    coOccurs: ["icon.cur.sikke", "icon.cur.ilham", "icon.cur.inci"],
    source: "§3.14 #182",
    maxFamilies: 3,
    deviation: "Üç istif üç malzemenin doğal tonundadır (kil, çakıl, filiz): nesne ikonu kuralı S03 (<= 3 ton) uygulandı. Kütüğün ucuna yıllık halkası (disc) eklendi.",
    parts: [
      part("log", capsule({ len: 34, t: 12 }).at(24, 37), clay("clay")),
      part("ring", disc({ d: 6 }).at(35, 37), clay("clay", 1), { minSize: 32, gap: 1.5 }),
      part("stone", rbox({ w: 16, h: 14, r: 4 }).at(15, 20), clay("pebble")),
      part("fiber", leaf({ len: 22, w: 11, angle: -55 }).at(33, 17), clay("sprout")),
    ],
    anim: {
      kind: "act",
      durMs: 600,
      parts: [
        { part: "log", keys: hop(0) },
        { part: "ring", keys: hop(0) },
        { part: "stone", keys: hop(0.2) },
        { part: "fiber", keys: hop(0.4) },
      ],
    },
  },
  1,
  -3.5,
);
