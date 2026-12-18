// Missing material (docs/35 §3.14 #247)
import { line, part } from "../grammar/motifs.ts";
import { capsule, ring } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.st.missing",
  concept: "missing",
  label: "Eksik malzeme",
  family: 3,
  core: true,
  coOccurs: ["icon.st.locked", "icon.st.new"],
  source: "§3.14 #247",
  deviation: "Malzeme ikonu olarak kütük biçimi (kalın capsule) kesik konturla çizildi; altında boş halka.",
  parts: [
    part("outline", capsule({ len: 34, t: 16 }).at(24, 18), line("ui.ink_soft", [9, 6])),
    part("slot", ring({ d: 14 }).at(24, 37), { style: "flat", color: "ui.ink_soft" }),
  ],
  anim: {
    kind: "loop",
    durMs: 2000,
    parts: [
      { part: "outline", keys: [{ t: 0, e: "inout" }, { t: 0.5, o: 0.45, e: "inout" }, { t: 1 }] },
      { part: "slot", origin: [24, 37], keys: [{ t: 0, e: "inout" }, { t: 0.5, s: 0.88, e: "inout" }, { t: 1 }] },
    ],
  },
};
