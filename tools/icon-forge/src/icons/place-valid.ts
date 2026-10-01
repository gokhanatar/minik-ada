// Yerleştirme: VALID (docs/35 §3.12; plan §4.3)
import { blok, clay, paper, part, sig } from "../grammar/motifs.ts";
import { rbox, ring, seg } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.place.valid",
  concept: "place_valid",
  label: "Geçerli yerleşim",
  family: 3,
  core: true,
  coOccurs: [],
  source: "§3.12 VALID",
  state: "valid",
  deviation: "docs/35'te VALID için piktogram yok (yalnız oturma animasyonu); rozet ve öğretici için yeşil Blok + onay çengeli + taban halkası tasarlandı.",
  parts: [
    part("halo", ring({ d: 38 }).at(24, 23), clay("grass", 1)),
    part("ground", rbox({ w: 26, h: 5, r: 2 }).at(24, 41.5), clay("clay", 3), { gap: 1.5 }),
    blok("blk", 24, 25.5, sig("valid"), { gap: 2 }),
    part("check", [seg([18.5, 25.5], [22.5, 29.5]), seg([22.5, 29.5], [29.5, 22])], paper),
  ],
  anim: {
    kind: "loop",
    durMs: 1400,
    parts: [
      { part: "blk", origin: [24, 35.5], keys: [{ t: 0 }, { t: 0.15, y: -4, e: "in" }, { t: 0.3, sy: 0.94, sx: 1.04, e: "back" }, { t: 0.45 }, { t: 1 }] },
      { part: "check", origin: [24, 35.5], keys: [{ t: 0 }, { t: 0.15, y: -4, e: "in" }, { t: 0.3, sy: 0.94, sx: 1.04, e: "back" }, { t: 0.45 }, { t: 1 }] },
      { part: "halo", origin: [24, 23], keys: [{ t: 0 }, { t: 0.3, s: 0.8, o: 0.2, e: "out" }, { t: 0.7 }, { t: 1 }] },
    ],
  },
};
