// Placement: BLOCKED / gate blocked (docs/35 §3.12)
import { clay, ev, figur, kblok, shiftRecipe, sig } from "../grammar/motifs.ts";
import type { Recipe } from "../recipe.ts";

const [wall, roof, door] = ev("", 31.5, 31, 0.85);
const [body, head] = figur("", 10.5, 40, 0.72, clay("clay", 3));
const walk = [{ t: 0, e: "inout" as const }, { t: 0.35, x: 2.5, e: "in" as const }, { t: 0.45, x: 3, sx: 0.9 }, { t: 0.6, x: 0, e: "out" as const }, { t: 1 }];

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.place.blocked",
    concept: "place_blocked",
    label: "Kapı engellendi",
    family: 3,
    core: true,
    coOccurs: [],
    source: "§3.12 BLOCKED",
    state: "block",
    deviation: "Kapı ile figür arasındaki kesik yol çizilmedi: 7 şekil sınırı ve 24 px okunurluğu için figür + blok + ev yeterli.",
    parts: [wall, roof, door, kblok("blk", 26, 34, sig("block"), { gap: 1.5 }), body, head],
    anim: {
      kind: "loop",
      durMs: 1800,
      parts: [
        { part: "body", origin: [10.5, 40], keys: walk },
        { part: "head", origin: [10.5, 40], keys: walk },
        { part: "blk", origin: [26, 40], keys: [{ t: 0 }, { t: 0.4, e: "out" }, { t: 0.48, sx: 0.92, x: 0.5 }, { t: 0.6 }, { t: 1 }] },
      ],
    },
  },
  0,
  -6,
);
