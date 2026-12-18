// Notebook / Island Notebook (docs/35 §3.14 #3)
import { accent, clay, paper, parilti, part } from "../grammar/motifs.ts";
import { capsule, leaf, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.nav.book",
  concept: "book",
  label: "Defter",
  family: 2,
  core: true,
  coOccurs: ["icon.nav.build", "icon.nav.me", "icon.nav.world", "icon.hud.photo"],
  source: "§3.14 #3",
  deviation:
    "Açık defter yerine kapalı defter: kağıt sayfalar krem zeminde siluetsiz kalıyordu (Q5). Gök kapak + koyu cilt sırtı + kağıt sayfa kenarı + mercan ayraç; kapakta Parıltı ve yaprak korunur.",
  parts: [
    part("pages", rbox({ w: 30, h: 36, r: 8 }).at(27, 24), paper),
    part("cover", rbox({ w: 30, h: 38, r: 8 }).at(21, 24), clay("sky"), { gap: 1.5 }),
    part("spine", rbox({ w: 7, h: 38, r: 4 }).at(9.5, 24), clay("sky", 3), { gap: 1.5 }),
    part("ribbon", capsule({ len: 12, t: 6, angle: 90 }).at(29, 37), accent, { gap: 1.5 }),
    part("spark", parilti(17, 18, 14), paper, { gap: 0 }),
    part("leaf", leaf({ len: 13, w: 7, angle: -40 }).at(24, 28), paper),
  ],
  anim: {
    kind: "act",
    durMs: 560,
    parts: [
      { part: "cover", origin: [6, 24], keys: [{ t: 0, e: "in" }, { t: 0.45, sx: 0.12 }, { t: 0.5, sx: 0.12, e: "out" }, { t: 1 }] },
      { part: "spark", origin: [6, 24], keys: [{ t: 0, e: "in" }, { t: 0.45, sx: 0.12 }, { t: 0.5, sx: 0.12, e: "out" }, { t: 1 }] },
      { part: "leaf", origin: [6, 24], keys: [{ t: 0, e: "in" }, { t: 0.45, sx: 0.12 }, { t: 0.5, sx: 0.12, e: "out" }, { t: 1 }] },
      { part: "ribbon", origin: [29, 32], keys: [{ t: 0, e: "inout" }, { t: 0.5, r: 12, e: "inout" }, { t: 1 }] },
    ],
  },
};
