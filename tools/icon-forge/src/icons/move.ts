// Taşı (docs/35 §3.14 #39)
import { accent, blok, part } from "../grammar/motifs.ts";
import { wedge } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const w = (x: number, y: number, a: number) => wedge({ base: 11, h: 8, r: 2 }).at(x, y).rot(a);

export const recipe: Recipe = {
  id: "icon.edit.move",
  concept: "move",
  label: "Taşı",
  family: 2,
  core: true,
  coOccurs: ["icon.edit.rotate", "icon.edit.scale", "icon.edit.duplicate", "icon.edit.color", "icon.act.stash", "icon.act.delete"],
  source: "§3.14 #39",
  parts: [
    blok("blk", 24, 24),
    part("heads", [w(24, 8, 0), w(40, 24, 90), w(24, 40, 180), w(8, 24, 270)], accent, { rep: "heads" }),
  ],
  anim: {
    kind: "act",
    durMs: 520,
    parts: [{ part: "blk", keys: [{ t: 0, e: "inout" }, { t: 0.45, x: 5, e: "back" }, { t: 1 }] }],
  },
};
