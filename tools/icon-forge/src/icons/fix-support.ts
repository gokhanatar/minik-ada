// Add support (docs/35 §3.14 #82)
import { accent, clay, part } from "../grammar/motifs.ts";
import { arrow, capsule, rbox } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.fix.support",
  concept: "fix_support",
  label: "Destek ekle",
  family: 2,
  core: true,
  coOccurs: ["icon.fix.drop", "icon.place.floating", "icon.place.unsupported"],
  source: "§3.14 #82",
  deviation: "Direğin iki yanına yukarı bakan iki kısa Ok (ui.accent) eklendi: direğin zeminden büyüdüğü statik karede de okunsun; FLOATING piktogramı ve yere indir ikonundan ayrışsın (Q2/Q3). Havadaki nesne Blok yerine geniş levha (rbox 30 x 13): direğe oturan yük olarak okunur.",
  parts: [
    part("post", capsule({ len: 20, t: 10, angle: 90 }).at(24, 31), clay("apricot")),
    part("ground", rbox({ w: 36, h: 5, r: 2 }).at(24, 41.5), clay("clay", 3), { gap: 1.5 }),
    part("heads", [arrow({ len: 15, head: 10, angle: -90 }).at(10.5, 28.5), arrow({ len: 15, head: 10, angle: -90 }).at(37.5, 28.5)], accent, { rep: "head" }),
    part("blk", rbox({ w: 30, h: 13, r: 4 }).at(24, 15.5), clay("clay"), { gap: 1.5 }),
  ],
  anim: {
    kind: "act",
    durMs: 560,
    parts: [
      { part: "post", origin: [24, 40], keys: [{ t: 0, e: "in" }, { t: 0.1, sy: 0.05 }, { t: 0.7, sy: 1.05, e: "back" }, { t: 0.85 }, { t: 1 }] },
      { part: "heads", keys: [{ t: 0, e: "inout" }, { t: 0.4, y: -4 }, { t: 1 }] },
    ],
  },
};
