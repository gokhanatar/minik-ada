// World (docs/35 §3.14 #4)
import { ada, clay, part, shiftRecipe } from "../grammar/motifs.ts";
import { wave } from "../grammar/shapes.ts";
import type { Part, Recipe } from "../recipe.ts";

function isle(n: string, x: number, y: number): Part[] {
  return ada(n, x, y, 18).map((p) => ({ ...p, rep: p.id.endsWith("soil") ? "soil" : "grass" }));
}

const bob = (d: number) => [{ t: 0 }, { t: d, e: "inout" as const }, { t: d + 0.25, y: -3, e: "inout" as const }, { t: d + 0.5 }, { t: 1 }];

// Optical centering: the whole recipe is translated (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.nav.world",
    concept: "world",
    label: "Dünya",
    family: 2,
    core: true,
    coOccurs: ["icon.nav.build", "icon.nav.me", "icon.nav.book", "icon.hud.photo"],
    source: "§3.14 #4",
    maxFamilies: 3,
    deviation: "Ada çapı 14 yerine 18: 24 px'te üç ada seçilebilsin. Ada motifi iki ton ailesi taşır (filiz + kil); deniz dalgası (gök) üçüncü aile olarak istisnadır.",
    parts: [
      part("waves", [wave({ len: 16, amp: 1.5, periods: 1.5 }).at(24, 39.5), wave({ len: 12, amp: 1.5, periods: 1.5 }).at(24, 24)], clay("sky"), { rep: "wave" }),
      ...isle("t", 24, 9),
      ...isle("l", 13, 27),
      ...isle("r", 35, 27),
    ],
    anim: {
      kind: "act",
      durMs: 600,
      parts: [
        { part: "tsoil", keys: bob(0) },
        { part: "tgrass", keys: bob(0) },
        { part: "rsoil", keys: bob(0.25) },
        { part: "rgrass", keys: bob(0.25) },
      ],
    },
  },
  0,
  -2,
);
