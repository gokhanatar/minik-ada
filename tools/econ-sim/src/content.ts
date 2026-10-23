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

export interface ContentGather {
  mat: Mat;
  slots: number;
  max: number;
  y: number;
  regen: number;
}

export interface ContentLevel {
  level: number;
  as: number;
  sikke: number;
  mats: Partial<Record<Mat, number>>;
  cp: number;
  /** Seviye şartındaki araştırma düğümlerinin en küçük kademesi (0 = yok). */
  tier: number;
  gather: ContentGather[];
}

export interface ContentBuilding {
  id: string;
  levels: ContentLevel[];
}

export interface ContentResearch {
  id: string;
  tier: number;
  minAs: number;
  cost: number;
  requires: string[];
}

export interface ContentRecipe {
  id: string;
  inputs: Partial<Record<Mat, number>>;
  station: string;
  stationLevel: number;
}

export interface SimContent {
  version: string;
  materials: ContentMaterial[];
  decor: ContentDecor[];
  buildings: ContentBuilding[];
  research: ContentResearch[];
  recipes: ContentRecipe[];
  /** Doğal kaynak noktası taşıyan dekorlar (ağaç, kaya). */
  natural: { id: string; gather: ContentGather }[];
  /** Başarımlar (docs/26 §3.6): kimlik ve kademe eşikleri. */
  achievements: { id: string; tiers: number[] }[];
}

type Req = { type: string; value?: number; id?: string; of?: Req[] };

function walkReq(r: Req | undefined, fn: (r: Req) => void): void {
  if (!r) return;
  fn(r);
  for (const x of r.of ?? []) walkReq(x, fn);
}

const SIZE: Record<string, 0 | 1 | 2> = { small: 0, medium: 1, large: 2 };

/** `ECON_SIM_DEFS` ortam değişkeni, deneme için başka bir defs klasörü gösterir (varsayılan: depodaki paket). */
export function defsDir(): string {
  if (process.env["ECON_SIM_DEFS"]) return process.env["ECON_SIM_DEFS"];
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

  const toMats = (list: { id: string; n: number }[] | undefined): Partial<Record<Mat, number>> => {
    const out: Partial<Record<Mat, number>> = {};
    for (const i of list ?? []) {
      const m = byContentId.get(i.id);
      if (m) out[m] = (out[m] ?? 0) + i.n;
    }
    return out;
  };
  const toGather = (g: { res: string; yield: number; max: number; regen: number; slots?: number }): ContentGather | null => {
    const m = byContentId.get(g.res);
    return m ? { mat: m, slots: g.slots ?? 1, max: g.max, y: g.yield, regen: g.regen } : null;
  };

  // Araştırma düğümleri (docs/65).
  const research: ContentResearch[] = [];
  for (const id of db.withPrefix("research")) {
    const r = db.get<{ tier?: number; minAs?: number; cost?: { inspire?: number }; requires?: string[] }>(id);
    if (r) research.push({ id, tier: r.tier ?? 0, minAs: r.minAs ?? 0, cost: r.cost?.inspire ?? 0, requires: r.requires ?? [] });
  }
  const tierOf = new Map(research.map((r) => [r.id, r.tier]));

  // Binalar (docs/10-11): seviye maliyeti, AS kapısı, araştırma şartı, CP, kaynak noktaları.
  const buildings: ContentBuilding[] = [];
  for (const id of db.withPrefix("bld")) {
    const b = db.get<{ unlock?: Req; levels?: { level: number; cost?: { currencies?: { id: string; n: number }[]; materials?: { id: string; n: number }[] }; requires?: Req; cpValue?: number; gather?: { res: string; yield: number; max: number; regen: number; slots: number }[] }[] }>(id);
    if (!b?.levels) continue;
    const levels: ContentLevel[] = b.levels.map((l, i) => {
      let as = 1;
      let tier = 0;
      walkReq(i === 0 ? b.unlock : l.requires, (r) => {
        if (r.type === "as_gte" && r.value) as = Math.max(as, r.value);
      });
      walkReq(l.requires, (r) => {
        if (r.type === "research" && r.id) {
          const t = tierOf.get(r.id) ?? 0;
          tier = tier === 0 ? t : Math.min(tier, t);
        }
      });
      const sikke = (l.cost?.currencies ?? []).filter((c) => c.id === "cur.soft.sikke_01").reduce((s, c) => s + c.n, 0);
      return { level: l.level, as, sikke, mats: toMats(l.cost?.materials), cp: l.cpValue ?? 0, tier, gather: (l.gather ?? []).map(toGather).filter((g): g is ContentGather => g !== null) };
    });
    buildings.push({ id, levels });
  }

  // Tarifler: istasyonlu olanlar (docs/22).
  const recipes: ContentRecipe[] = [];
  for (const id of db.withPrefix("rcp")) {
    const r = db.get<{ inputs?: { id: string; n: number }[]; station?: string; stationLevel?: number }>(id);
    if (r && r.station && r.station !== "none") recipes.push({ id, inputs: toMats(r.inputs), station: r.station, stationLevel: r.stationLevel ?? 1 });
  }

  const natural: { id: string; gather: ContentGather }[] = [];
  const decor: ContentDecor[] = [];
  for (const id of db.withPrefix("deco")) {
    if (db.get<{ variantOf?: string }>(id)?.variantOf) continue; // seçenekler ailenin kökünü sayar
    const d = db.get<{ sizeClass?: string; cpValue?: number; recipe?: string; category?: string; spatial?: { footprint?: { w: number; d: number } }; gather?: { res: string; yield: number; max: number; regen: number } }>(id);
    if (!d) continue;
    if (d.gather) {
      const g = toGather(d.gather);
      if (g) natural.push({ id, gather: g });
    }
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
  const achievements: { id: string; tiers: number[] }[] = [];
  for (const id of db.withPrefix("ach")) {
    const a = db.get<{ tiers?: { at: number }[] }>(id);
    if (a?.tiers) achievements.push({ id, tiers: a.tiers.map((t) => t.at) });
  }
  return { version: db.contentVersion, materials, decor, buildings, research, recipes, natural, achievements };
}
