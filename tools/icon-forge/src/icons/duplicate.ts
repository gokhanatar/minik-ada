// Duplicate (docs/35 §3.14 #42)
import { blok, clay } from "../grammar/motifs.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.edit.duplicate",
  concept: "duplicate",
  label: "Çoğalt",
  family: 2,
  core: true,
  coOccurs: ["icon.edit.move", "icon.edit.rotate", "icon.act.stash", "icon.act.delete"],
  source: "§3.14 #42",
  deviation: "Arka Blok kayması 6 yerine 10 birim: 24 px'te ikinci blok seçilebilsin.",
  parts: [blok("back", 29, 19, clay("clay", 1)), blok("front", 19, 29, clay("clay"), { gap: 2 })],
  anim: {
    kind: "act",
    durMs: 460,
    parts: [{ part: "back", keys: [{ t: 0, e: "in" }, { t: 0.14, x: -10, y: 10, s: 0.9, e: "back" }, { t: 0.85 }, { t: 1 }] }],
  },
};
