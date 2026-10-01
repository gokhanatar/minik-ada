import { ContentDb, type ContentPack } from "@minik/content";
import { buildContent } from "@minik/content/compiler";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MAT_CONTENT_ID, MATS, type Mat } from "./config";

/**
 * Depodaki gerçek içerik paketinden (packages/content/defs) simülatörün kullandığı alanlar:
 * malzeme tavanları ve taban değerleri, dekorların boyut sınıfı, kopya maliyeti ve CP değeri.
 * İçerik derlenemezse simülatör durur (yanlış içerikle denge sayısı üretilmez).
 */

export interface ContentMaterial {
  mat: Mat;
  id: string;
  caps: number[];
  sellCoin: number;
}

export interface ContentDecor {
  id: string;
  sizeClass: 0 | 1 | 2;
  footprintCells: number;
  cpValue: number;
  inputs: Partial<Record<Mat, number>>;
  coin: number;
  category: string;
}

export interface SimContent {
  version: string;
  materials: ContentMaterial[];
  decor: ContentDecor[];
}

const SIZE: Record<string, 0 | 1 | 2> = { small: 0, medium: 1, large: 2 };

export function defsDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  return join(here, "..", "..", "..", "packages", "content", "defs");
}

export function loadContent(dir = defsDir()): SimContent {
  const res = buildContent(dir, "1.0.0");
  if (!res.ok || !res.output) throw new Error(`içerik derlenemedi: ${res.issues.map((i) => `${i.rule} ${i.message}`).join("; ")}`);
  const db = new ContentDb(Object.values(res.output.packs) as ContentPack[]);
  const byContentId = new Map<string, Mat>(MATS.map((m) => [MAT_CONTENT_ID[m], m]));

  const materials: ContentMaterial[] = [];
  for (const m of MATS) {
    const d = db.get<{ caps?: number[]; sellCoin?: number }>(MAT_CONTENT_ID[m]);
    if (!d) continue;
    materials.push({ mat: m, id: MAT_CONTENT_ID[m], caps: d.caps ?? [], sellCoin: d.sellCoin ?? 0 });
  }

  const decor: ContentDecor[] = [];
  for (const id of db.withPrefix("deco")) {
    const d = db.get<{ sizeClass?: string; cpValue?: number; recipe?: string; category?: string; spatial?: { footprint?: { w: number; d: number } } }>(id);
    if (!d) continue;
    const rcp = d.recipe ? db.get<{ inputs?: { id: string; n: number }[]; coin?: number }>(d.recipe) : undefined;
    const inputs: Partial<Record<Mat, number>> = {};
    for (const i of rcp?.inputs ?? []) {
      const m = byContentId.get(i.id);
      if (m) inputs[m] = (inputs[m] ?? 0) + i.n;
    }
    const fp = d.spatial?.footprint;
    decor.push({
      id,
      sizeClass: SIZE[d.sizeClass ?? "small"] ?? 0,
      footprintCells: fp ? fp.w * fp.d : 1,
      cpValue: d.cpValue ?? 0,
      inputs,
      coin: rcp?.coin ?? 0,
      category: d.category ?? "",
    });
  }
  return { version: db.contentVersion, materials, decor };
}
