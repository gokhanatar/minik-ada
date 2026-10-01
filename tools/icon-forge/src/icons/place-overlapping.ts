// Yerleştirme: OVERLAPPING / yumuşak çakışma (docs/35 §3.12)
import { clay, part } from "../grammar/motifs.ts";
import { disc, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const box = rbox({ w: 20, h: 20, r: 4 }).at(30, 24).rot(45);
const ball = disc({ d: 22 }).at(16, 24);

export const recipe: Recipe = {
  id: "icon.place.overlapping",
  concept: "place_overlapping",
  label: "İç içe (yumuşak çakışma)",
  family: 3,
  core: true,
  coOccurs: [],
  source: "§3.12 OVERLAPPING",
  state: "warn",
  deviation: "rbox 45 derece döndürülmüş (eşkenar dörtgen): disk + kare siluetinin sikke ve katı çakışma piktogramlarından ayrışması için (Q2).",
  parts: [
    part("box", box, clay("honey")),
    part("ball", ball, clay("mint", 3)),
    part("mix", ball, clay("mint", 1), { clip: [box], clipFollows: "box" }),
  ],
  anim: {
    kind: "loop",
    durMs: 1800,
    parts: [
      { part: "ball", keys: [{ t: 0, e: "inout" }, { t: 0.5, x: -3, e: "inout" }, { t: 1 }] },
      { part: "mix", keys: [{ t: 0, e: "inout" }, { t: 0.5, x: -3, e: "inout" }, { t: 1 }] },
      { part: "box", keys: [{ t: 0, e: "inout" }, { t: 0.5, x: 3, e: "inout" }, { t: 1 }] },
    ],
  },
};
