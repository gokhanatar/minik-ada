// Ayarlar (ebeveyn kapısı arkasında) (docs/35 §3.14 #12)
import { clay, part } from "../grammar/motifs.ts";
import { burst, disc } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

export const recipe: Recipe = {
  id: "icon.nav.settings",
  concept: "settings",
  label: "Ayarlar (ebeveyn)",
  family: 2,
  core: false,
  coOccurs: [],
  source: "§3.14 #12",
  deviation: "Dış çap 34 yerine 38, göbek boşluğu 10 yerine 12: 24 px'te dişler ve boşluk okunur. Çakıl D3: D2 krem zeminde ayrışmıyordu (Q5). 8 katlı simetri: 45 derece dönüş sonunda statik kareye görünmez geçiş.",
  parts: [part("gear", burst({ n: 8, d: 38, di: 27, profile: "gear" }).at(24, 24), clay("pebble", 3), { cut: [disc({ d: 12 }).at(24, 24)] })],
  anim: {
    kind: "act",
    durMs: 560,
    parts: [{ part: "gear", origin: [24, 24], keys: [{ t: 0, e: "back" }, { t: 0.8, r: 45 }, { t: 0.999, r: 45 }, { t: 1 }] }],
  },
};
