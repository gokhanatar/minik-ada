// Back to island / home (docs/35 §3.14 #16)
import { ada, clay, ev, part, shiftRecipe } from "../grammar/motifs.ts";
import { capsule, disc } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const [soil, grass] = ada("", 24, 31.5, 30);
const [wall, roof, door] = ev("", 19, 21.75, 0.75);
const trunk = part("trunk", capsule({ len: 10, angle: 90 }).at(36, 24), clay("clay", 3));
const crown = part("crown", disc({ d: 12 }).at(36, 16.5), clay("sprout", 3), { gap: 1.5 });
const hop = [{ t: 0, e: "out" as const }, { t: 0.35, y: -4 }, { t: 0.6, sy: 0.92, e: "back" as const }, { t: 0.8 }, { t: 1 }];

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.nav.island_home",
    concept: "island_home",
    label: "Ev (adaya dön)",
    family: 2,
    core: true,
    coOccurs: [],
    source: "§3.14 #16",
    maxFamilies: 3,
    deviation: "Ada (filiz + kil) ve Ev (kil + mercan çatı) motiflerinin birleşimi doğal olarak 3 ton ailesi taşır; docs/35 reçetesinin kendisi bu birleşimi ister. Ev sola alındı ve sağa küçük ağaç eklendi: ev + ada siluetinin Ben (figür) siluetinden ayrışması için.",
    parts: [trunk, crown, soil, grass, wall, roof, door],
    anim: {
      kind: "act",
      durMs: 520,
      parts: [
        { part: "wall", origin: [19, 28], keys: hop },
        { part: "roof", origin: [19, 28], keys: hop },
        { part: "door", origin: [19, 28], keys: hop },
      ],
    },
  },
  0,
  -1.5,
);
