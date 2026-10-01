// Yinele (docs/35 §3.14 #21): geri al'ın aynası.
import type { Recipe } from "../recipe.ts";
import { undoParts } from "./undo.ts";

export const recipe: Recipe = {
  id: "icon.act.redo",
  concept: "redo",
  label: "Yinele",
  family: 2,
  core: true,
  coOccurs: ["icon.act.undo"],
  source: "§3.14 #21",
  mirrorOf: "icon.act.undo",
  parts: undoParts(true),
  anim: {
    kind: "act",
    durMs: 520,
    parts: [
      { part: "arc", origin: [24, 25], keys: [{ t: 0, e: "inout" }, { t: 0.55, r: 50, e: "back" }, { t: 1 }] },
      { part: "blk", keys: [{ t: 0, e: "inout" }, { t: 0.5, x: 4, e: "back" }, { t: 1 }] },
    ],
  },
};
