// Rotate (docs/35 §3.14 #40)
import { accent, blokShape, clay, part, shiftRecipe } from "../grammar/motifs.ts";
import { arc, arcArrowHead } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const spin = [{ t: 0, e: "back" as const }, { t: 0.55, r: 90 }, { t: 0.75, r: 90, e: "inout" as const }, { t: 1 }];

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.edit.rotate",
    concept: "rotate",
    label: "Döndür",
    family: 2,
    core: true,
    coOccurs: ["icon.edit.move", "icon.edit.scale", "icon.edit.duplicate", "icon.edit.color", "icon.act.stash", "icon.act.delete"],
    source: "§3.14 #40",
    deviation: "Yay yarıçapı 19 yerine 18: dış kenar güvenli alanda (4..44) kalır. Blok statik karede 15 derece eğik: dönüş fikri durağan halde de görünsün ve taşı ikonundan ayrışsın (Q3).",
    parts: [
      part("blk", blokShape(24, 24).rot(-15), clay("clay")),
      part("arc", [arc({ r: 18, a0: -205, a1: 30 }).at(24, 24), arcArrowHead({ cx: 24, cy: 24, r: 18, at: 30, dir: 1, base: 13, h: 11 })], accent),
    ],
    anim: {
      kind: "act",
      durMs: 560,
      parts: [
        { part: "blk", origin: [24, 24], keys: spin },
        { part: "arc", origin: [24, 24], keys: spin },
      ],
    },
  },
  0,
  2,
);
