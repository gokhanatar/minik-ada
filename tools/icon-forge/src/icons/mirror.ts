// Aynala (docs/35 §3.14 #43)
import { clay, flat, part } from "../grammar/motifs.ts";
import { capsule, wedge } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.edit.mirror",
  concept: "mirror",
  label: "Aynala",
  family: 2,
  core: false,
  coOccurs: [],
  source: "§3.14 #43",
  parts: [
    part("axis", [7, 15.5, 24, 32.5, 41].map((y) => capsule({ len: 6, angle: 90 }).at(24, y)), flat("ui.ink_soft"), { rep: "axis" }),
    part("ghost", wedge({ base: 24, h: 15, r: 4, angle: 90 }).at(34.5, 24), clay("coral", 1)),
    part("solid", wedge({ base: 24, h: 15, r: 4, angle: -90 }).at(13.5, 24), clay("coral")),
  ],
  anim: {
    kind: "act",
    durMs: 560,
    parts: [{ part: "solid", origin: [24, 24], keys: [{ t: 0, e: "inout" }, { t: 0.5, sx: -1 }, { t: 0.7, sx: -1, e: "inout" }, { t: 1 }] }],
  },
};
