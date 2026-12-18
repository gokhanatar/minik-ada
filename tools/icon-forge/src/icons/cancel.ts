// Cancel (docs/35 §3.14 #19, §3.10)
import { clay, part, sig } from "../grammar/motifs.ts";
import { rbox, seg } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const shake = [
  { t: 0, e: "inout" as const },
  { t: 0.18, x: -4, e: "inout" as const },
  { t: 0.42, x: 4, e: "inout" as const },
  { t: 0.66, x: -3, e: "inout" as const },
  { t: 0.86, x: 2, e: "out" as const },
  { t: 1 },
];

export const recipe: Recipe = {
  id: "icon.act.cancel",
  concept: "cancel",
  label: "İptal",
  family: 2,
  core: true,
  coOccurs: ["icon.act.confirm"],
  source: "§3.14 #19",
  deviation: "Zemin ui.line yerine çakıl D2: ui.line krem zeminde kaybolur (Q5); §3.10'daki ui.ink_soft zemin kırmızı çarpıyla döteranopide birleşir.",
  parts: [
    part("plate", rbox({ w: 36, h: 36, r: 12 }).at(24, 24), clay("pebble"), { plate: true }),
    part("cross", [seg([16.5, 16.5], [31.5, 31.5]), seg([31.5, 16.5], [16.5, 31.5])], sig("block")),
  ],
  anim: {
    kind: "act",
    durMs: 480,
    parts: [
      { part: "plate", keys: shake },
      { part: "cross", keys: shake },
    ],
  },
};
