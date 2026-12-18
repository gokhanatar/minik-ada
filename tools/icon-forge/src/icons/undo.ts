// Undo (docs/35 §3.14 #20). Redo is the mirror of this recipe.
import { accent, clay, kblok, part } from "../grammar/motifs.ts";
import { arc, arcArrowHead, type Shape } from "../grammar/shapes.ts";
import type { Part, Recipe } from "../recipe.ts";

export function undoParts(mirror: boolean): Part[] {
  const f = (s: Shape): Shape => (mirror ? s.flipX(24) : s);
  return [
    part("arc", [f(arc({ r: 15, a0: 180, a1: 445 }).at(24, 25)), f(arcArrowHead({ cx: 24, cy: 25, r: 15, at: 180, dir: -1, base: 13, h: 11 }))], accent),
    kblok("blk", 24, 25, clay("clay")),
  ];
}

export const recipe: Recipe = {
  id: "icon.act.undo",
  concept: "undo",
  label: "Geri al",
  family: 2,
  core: true,
  coOccurs: ["icon.act.redo"],
  source: "§3.14 #20",
  parts: undoParts(false),
  anim: {
    kind: "act",
    durMs: 520,
    parts: [
      { part: "arc", origin: [24, 25], keys: [{ t: 0, e: "inout" }, { t: 0.55, r: -50, e: "back" }, { t: 1 }] },
      { part: "blk", keys: [{ t: 0, e: "inout" }, { t: 0.5, x: -4, e: "back" }, { t: 1 }] },
    ],
  },
};
