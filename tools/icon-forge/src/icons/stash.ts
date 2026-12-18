// Store / move to inventory (docs/35 §3.14 #23)
import { accent, clay, kblok, kutu, part } from "../grammar/motifs.ts";
import { arrow } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const [box, lid] = kutu("", 24, 33);

export const recipe: Recipe = {
  id: "icon.act.stash",
  concept: "stash",
  label: "Sakla (envantere)",
  family: 2,
  core: true,
  coOccurs: ["icon.edit.move", "icon.edit.rotate", "icon.edit.duplicate", "icon.act.delete"],
  source: "§3.14 #23",
  deviation:
    "Statik karede kapak kapalı, Blok yerine Küçük blok: açık kapak + blok + ok 40 birime ve optik merkez sınırına sığmıyor. Kapak act animasyonunda 35 derece açılır, blok iner, kapak kapanır.",
  parts: [kblok("blk", 21, 10, clay("clay")), lid, box, part("arrow", arrow({ len: 15, head: 11, angle: 90 }).at(37, 11.5), accent, { gap: 1.5 })],
  anim: {
    kind: "act",
    durMs: 600,
    parts: [
      { part: "lid", origin: [8, 22], keys: [{ t: 0, e: "out" }, { t: 0.25, r: -35 }, { t: 0.6, r: -35, e: "back" }, { t: 0.8 }, { t: 1 }] },
      { part: "blk", keys: [{ t: 0 }, { t: 0.2, e: "in" }, { t: 0.55, x: 3, y: 18 }, { t: 0.6, x: 3, y: 18, o: 0 }, { t: 0.85, o: 0 }, { t: 1, e: "out" }] },
      { part: "arrow", keys: [{ t: 0, e: "inout" }, { t: 0.4, y: 4 }, { t: 1 }] },
    ],
  },
};
