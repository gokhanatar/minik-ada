// Inspiration badge (docs/35 §3.14 #188; a 2D icon in the same language until the family 1 render arrives)
import { clay, parilti, part } from "../grammar/motifs.ts";
import { drop } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.cur.ilham",
  concept: "ilham",
  label: "İlham",
  family: 1,
  core: true,
  coOccurs: ["icon.cur.sikke", "icon.cur.inci", "icon.cat.materials"],
  source: "§3.14 #188",
  deviation: "Aile 1 yerine aynı gramerde 2B ikon: lavanta damla taş + ışıklı çekirdek (emit.warm) + iki parıltı.",
  parts: [
    part("stone", drop({ h: 35, w: 28 }).at(23, 25).rot(-18), clay("lavender")),
    part("core", drop({ h: 15, w: 11 }).at(23, 30).rot(-18, 23, 25), { style: "clay", ramp: { emit: "warm" } }),
    part("sparks", [parilti(38, 10, 12), parilti(9, 14, 9)], clay("lavender", 3), { rep: "spark", minSize: 32 }),
  ],
  anim: {
    kind: "act",
    durMs: 600,
    parts: [
      { part: "core", origin: [23, 33], keys: [{ t: 0, e: "inout" }, { t: 0.4, s: 1.25 }, { t: 1, e: "back" }] },
      { part: "sparks", origin: [24, 12], keys: [{ t: 0 }, { t: 0.5, s: 1.15, r: 20, e: "out" }, { t: 1 }] },
    ],
  },
};
