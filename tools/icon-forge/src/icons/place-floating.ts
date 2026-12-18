// Placement: FLOATING / in the air (docs/35 §3.12)
import { blok, clay, flat, part, sig } from "../grammar/motifs.ts";
import { capsule } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.place.floating",
  concept: "place_floating",
  label: "Havada",
  family: 3,
  core: true,
  coOccurs: ["icon.fix.drop"],
  source: "§3.12 FLOATING",
  state: "float",
  parts: [
    part("ground", capsule({ len: 30, t: 6 }).at(24, 41), clay("clay", 3)),
    part("dash", [capsule({ len: 5, angle: 90 }).at(24, 27.5), capsule({ len: 5, angle: 90 }).at(24, 33.5)], flat("ui.ink_soft"), { rep: "dash" }),
    blok("blk", 24, 14, sig("float")),
  ],
  anim: {
    kind: "loop",
    durMs: 1600,
    parts: [{ part: "blk", keys: [{ t: 0, e: "inout" }, { t: 0.5, y: 2.5, e: "inout" }, { t: 1 }] }],
  },
};
