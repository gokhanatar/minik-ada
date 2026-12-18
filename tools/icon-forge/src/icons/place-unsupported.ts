// Placement: UNSUPPORTED / no support (docs/35 §3.12)
import { clay, part, shiftRecipe, sig } from "../grammar/motifs.ts";
import { disc, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.place.unsupported",
    concept: "place_unsupported",
    label: "Desteksiz",
    family: 3,
    core: true,
    coOccurs: ["icon.fix.drop", "icon.fix.support"],
    source: "§3.12 UNSUPPORTED",
    state: "float",
    deviation: "İkinci blok 14 birim, boşluk 3 yerine 9: yanıp sönen kopuk bağlantı noktası 2 birim boşlukla sığsın.",
    parts: [
      part("ground", rbox({ w: 38, h: 5, r: 2 }).at(24, 41.5), clay("clay", 3)),
      part("base", rbox({ w: 18, h: 18, r: 4 }).at(13, 30), clay("clay"), { gap: 1.5 }),
      part("ghost", rbox({ w: 14, h: 14, r: 4 }).at(37, 21), sig("float")),
      part("spark", disc({ d: 5 }).at(26.5, 24), sig("float")),
    ],
    anim: {
      kind: "loop",
      durMs: 1600,
      parts: [
        { part: "spark", origin: [26.5, 24], keys: [{ t: 0 }, { t: 0.2, o: 0.1, s: 0.6 }, { t: 0.4 }, { t: 0.6, o: 0.1, s: 0.6 }, { t: 0.8 }, { t: 1 }] },
        { part: "ghost", origin: [37, 28], keys: [{ t: 0 }, { t: 0.1, r: 4, e: "inout" }, { t: 0.2, r: -4, e: "inout" }, { t: 0.3, r: 3, e: "inout" }, { t: 0.4 }, { t: 1 }] },
      ],
    },
  },
  0,
  -6.5,
);
