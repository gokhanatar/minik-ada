// Confirm (docs/35 §3.14 #18, §3.10)
import { part, paper, sig } from "../grammar/motifs.ts";
import { disc, seg } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const nod = [
  { t: 0, e: "out" as const },
  { t: 0.2, y: -4, e: "in" as const },
  { t: 0.4, y: 0, sy: 0.96, e: "out" as const },
  { t: 0.6, y: -3, e: "in" as const },
  { t: 0.8, y: 0, e: "back" as const },
  { t: 1 },
];

export const recipe: Recipe = {
  id: "icon.act.confirm",
  concept: "confirm",
  label: "Onayla",
  family: 2,
  core: true,
  coOccurs: ["icon.act.cancel"],
  source: "§3.14 #18",
  parts: [
    part("disc", disc({ d: 40 }).at(24, 24), sig("valid"), { plate: true }),
    part("check", [seg([15, 24.5], [21, 30.5]), seg([21, 30.5], [33, 18.5])], paper),
  ],
  anim: {
    kind: "act",
    durMs: 480,
    parts: [
      { part: "disc", origin: [24, 44], keys: nod },
      { part: "check", origin: [24, 44], keys: nod },
    ],
  },
};
