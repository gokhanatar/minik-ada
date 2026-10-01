// Sikke rozeti (docs/35 §3.14 #187; aile 1 render'ı gelene kadar aynı dilde 2B ikon)
import { clay, part, shiftRecipe } from "../grammar/motifs.ts";
import { burst, capsule, disc } from "../grammar/shapes.ts";
import type { Recipe } from "../recipe.ts";

const spin = [{ t: 0, e: "inout" as const }, { t: 0.35, sx: 0.08 }, { t: 0.7, e: "back" as const }, { t: 1 }];
const coin = (id: string, y: number) => part(id, capsule({ len: 22, t: 7 }).at(32, y), clay("honey"), { gap: 1.5, rep: "stack" });

// Optik merkezleme: tüm reçete ötelenir (docs/35 §3.9).
export const recipe: Recipe = shiftRecipe(
  {
    id: "icon.cur.sikke",
    concept: "sikke",
    label: "Sikke",
    family: 1,
    core: true,
    coOccurs: ["icon.cur.ilham", "icon.cur.inci", "icon.cat.materials"],
    source: "§3.14 #187",
    deviation:
      "Aile 1 (model render'ı) yerine aynı gramerde 2B ikon: önde kalın kil para (kil D3 kenar + bal yüz + kabartma parıltı), arkada üç sikkelik istif. Kabartma ada silueti 24-48 px'te yüz gibi okunduğu için parıltıyla değiştirildi. İstif, yuvarlak kütleli ilham/inci ikonlarından siluet ayrışması için (Q2/Q3).",
    parts: [
      coin("s3", 40),
      coin("s2", 32.5),
      coin("s1", 25),
      part("edge", disc({ d: 26 }).at(17, 31), clay("clay", 3), { gap: 1.5 }),
      part("face", disc({ d: 26 }).at(17, 27), clay("honey")),
      part("emboss", burst({ n: 4, d: 16, di: 6, profile: "star" }).at(17, 27), clay("clay", 3)),
    ],
    anim: {
      kind: "act",
      durMs: 600,
      parts: [
        { part: "edge", origin: [17, 29], keys: spin },
        { part: "face", origin: [17, 29], keys: spin },
        { part: "emboss", origin: [17, 29], keys: spin },
        { part: "s1", keys: [{ t: 0 }, { t: 0.5, e: "out" }, { t: 0.7, y: -3, e: "back" }, { t: 0.9 }, { t: 1 }] },
      ],
    },
  },
  0,
  -6,
);
