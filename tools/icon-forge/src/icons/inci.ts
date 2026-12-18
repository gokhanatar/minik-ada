// Pearls badge (docs/35 §3.14 #189; a 2D icon in the same language until the family 1 render arrives)
import { clay, paper, parilti, part, shiftRecipe } from "../grammar/motifs.ts";
import { disc, dome } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.cur.inci",
    concept: "inci",
    label: "İnci",
    family: 1,
    core: false,
    coOccurs: ["icon.cur.sikke", "icon.cur.ilham", "icon.cat.materials"],
    source: "§3.14 #189",
    deviation: "Aile 1 yerine aynı gramerde 2B ikon: yarı açık istiridye (leylak) içinde inci + parıltı.",
    parts: [
      part("top", dome({ d: 32, cut: 0.4 }).at(23, 18).rot(-20, 8, 25), clay("lilac")),
      part("pearl", disc({ d: 15 }).at(24, 27), paper, { gap: 1.5 }),
      part("bottom", dome({ d: 38, cut: 0.36 }).rot(180).at(24, 37), clay("lilac", 3), { gap: 1.5 }),
      part("spark", parilti(37, 21, 10), clay("lilac", 3), { minSize: 32 }),
    ],
    anim: {
      kind: "act",
      durMs: 560,
      parts: [
        { part: "top", origin: [8, 25], keys: [{ t: 0, e: "inout" }, { t: 0.4, r: -12 }, { t: 1, e: "back" }] },
        { part: "spark", origin: [36, 22], keys: [{ t: 0 }, { t: 0.4, s: 1.4, r: 45, e: "out" }, { t: 1 }] },
      ],
    },
  },
  1,
  -2,
);
