// Yeni (docs/35 §3.14 #245)
import { clay, part } from "../grammar/motifs.ts";
import { burst, disc } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.st.new",
  concept: "new",
  label: "Yeni",
  family: 3,
  core: true,
  coOccurs: ["icon.st.locked", "icon.st.missing"],
  source: "§3.14 #245",
  deviation: "Parıltı dış çapı 20 yerine 34: rozet 24 px'te tek başına okunur (Q1).",
  parts: [
    part("star", burst({ n: 4, d: 34, di: 11, profile: "star" }).at(22, 25), clay("coral")),
    part("d1", disc({ d: 7 }).at(38.5, 10.5), clay("honey"), { rep: "dot" }),
    part("d2", disc({ d: 5 }).at(40, 37), clay("coral", 1), { rep: "dot" }),
  ],
  anim: {
    kind: "loop",
    durMs: 1600,
    parts: [
      { part: "star", origin: [22, 25], keys: [{ t: 0, e: "inout" }, { t: 0.5, r: 45, s: 0.9, e: "inout" }, { t: 0.999, r: 90 }, { t: 1 }] },
      { part: "d1", origin: [38.5, 10.5], keys: [{ t: 0 }, { t: 0.25, o: 0.25, s: 0.6 }, { t: 0.5 }, { t: 1 }] },
      { part: "d2", origin: [40, 37], keys: [{ t: 0 }, { t: 0.5 }, { t: 0.75, o: 0.25, s: 0.6 }, { t: 1 }] },
    ],
  },
};
