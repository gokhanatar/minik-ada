// Build / build mode (docs/35 §3.14 #1)
import { ada, blok, clay, kblok, shiftRecipe } from "../grammar/motifs.ts";
import type { Recipe } from "../recipe.ts";

const [soil, grass] = ada("", 24, 29.5, 34);

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.nav.build",
    concept: "build",
    label: "Kur (yapı modu)",
    family: 2,
    core: true,
    coOccurs: ["icon.nav.me", "icon.nav.book", "icon.nav.world", "icon.hud.photo"],
    source: "§3.14 #1",
    deviation: "Küçük blok Blok'un üstünde değil yanında havada: dikey 40 birime ada + iki blok sığmaz. Blok çimden 1.5 birim boşlukla ayrılır (Q4).",
    parts: [soil, grass, blok("blk", 16, 14, clay("clay"), { gap: 1.5 }), kblok("kb", 34, 11, clay("clay", 1))],
    anim: {
      kind: "act",
      durMs: 520,
      parts: [
        { part: "kb", origin: [34, 17], keys: [{ t: 0, e: "in" }, { t: 0.45, y: 7 }, { t: 0.55, y: 7, sy: 0.85, sx: 1.1, e: "back" }, { t: 0.75, y: 7 }, { t: 0.85, y: 7, o: 0 }, { t: 0.9, o: 0 }, { t: 1 }] },
      ],
    },
  },
  1.5,
  0,
);
