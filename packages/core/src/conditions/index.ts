import type { Condition, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../ports";
import { idIndex } from "../shared/id-table";

/**
 * Veri tanımlı koşul dili değerlendiricisi (docs/47 §3.4). Saf yüklem: yan etkisiz, sayaçsız.
 * Sistemler birbirini içe aktarmadığı için ortak okuma burada durur; görev, bina, NPC ve
 * mağaza aynı anlamı paylaşır.
 *
 * Henüz sistemi yazılmamış dallar (koleksiyon, yaratım, dünya, etkinlik...) docs/47
 * şekline göre gevşek okunur: dal ya da alan yoksa koşul `false` (çökme yok). Bilinmeyen tip
 * ve derinlik sınırını aşan düğüm de `false` döner (docs/47 §5 "condition_unknown_type").
 */

/** Birleştirici iç içe derinliği (docs/47 §3.4: kök dahil en çok 3 düzey). */
export const CONDITION_DEPTH_MAX = 3;

export interface EvalOptions {
  /** Ada indeksi (1.0: 0). */
  island?: number;
}

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose => !!v && typeof v === "object" && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);

/** Oyun içi evre (docs/08 §3.12): 40 dk döngü; gün doğumu 5, gündüz 18, gün batımı 5, gece 12 dk. */
export type DayPhase = "sunrise" | "day" | "sunset" | "night";
const DAY_MS = 40 * 60 * 1000;
export function dayPhaseOf(root: SaveRoot): DayPhase {
  const o = root.meta.clock.phaseOverride ?? (root.world as Loose | undefined)?.["dayPhase"];
  if (o === "sunrise" || o === "day" || o === "sunset" || o === "night") return o;
  const m = Math.floor((((root.meta.clock.cycleMs % DAY_MS) + DAY_MS) % DAY_MS) / 60000);
  if (m < 5) return "sunrise";
  if (m < 23) return "day";
  if (m < 28) return "sunset";
  return "night";
}

/** Bina seviyesi (kurulu değilse 0) ve uzmanlığı. */
export function buildingLevel(root: SaveRoot, id: string): { level: number; spec?: string } {
  const ix = idIndex(root, id);
  if (ix < 0) return { level: 0 };
  const row = arr(root.buildings).find((b) => isObj(b) && b["defIx"] === ix) as Loose | undefined;
  if (!row) return { level: 0 };
  const spec = typeof row["spec"] === "string" ? row["spec"] : undefined;
  return { level: num(row["level"]) ?? 1, ...(spec !== undefined ? { spec } : {}) };
}

/** Kurulu binaların seviyeleri (içerik kimliğiyle). */
export function buildingLevels(root: SaveRoot): { id: string; level: number }[] {
  const out: { id: string; level: number }[] = [];
  for (const b of arr(root.buildings)) {
    if (!isObj(b)) continue;
    const id = root.idTable[num(b["defIx"]) ?? -1];
    if (id) out.push({ id, level: num(b["level"]) ?? 1 });
  }
  return out;
}

export interface PlacedFilter {
  id?: string | undefined;
  tag?: string | undefined;
  zoneTag?: string | undefined;
  /** Aynı tanım bir kez sayılır. */
  distinct?: boolean | undefined;
  /** Bina nesnelerini sayma (görev "yerleştir" hedefi binayı `build` ile sayar). */
  skipBuildings?: boolean | undefined;
  /** Toplanabilir doğa nesnelerini (`gather` alanı olan dekor) sayma (öğretici başlangıç ağaç ve kayası). */
  skipGather?: boolean | undefined;
}

const tagsOf = (content: ContentLookup, id: string): readonly string[] => content.get<{ tags?: string[] }>(id)?.tags ?? [];

/**
 * Adada şu an duran nesneler (ref -> idTable -> içerik kimliği/etiketi). Yaratımlar (ref < 0)
 * kimlik/etiket süzgeci yokken sayılır. `zoneTag`: nesnenin bağlı olduğu bölgenin etiketi.
 */
export function countPlaced(root: SaveRoot, content: ContentLookup, f: PlacedFilter, island = 0): number {
  const isl = root.islands[island];
  if (!isl) return 0;
  let zoneTagOf: Map<number, string> | undefined;
  if (f.zoneTag) {
    zoneTagOf = new Map();
    for (const z of arr(isl.zones)) if (isObj(z) && typeof z["id"] === "number" && typeof z["tag"] === "string") zoneTagOf.set(z["id"], z["tag"]);
  }
  const seen = new Set<string>();
  let n = 0;
  for (const o of isl.objects) {
    const ref = o[1] >= 0 ? root.idTable[o[1]] : undefined;
    if ((f.id || f.tag) && !ref) continue;
    if (f.skipBuildings && ref?.startsWith("bld.")) continue;
    if (f.skipGather && ref && content.get<{ gather?: unknown }>(ref)?.gather) continue;
    if (f.id && ref !== f.id) continue;
    if (f.tag && !tagsOf(content, ref!).includes(f.tag)) continue;
    if (zoneTagOf) {
      const extra = isl.objectExtra[String(o[0])] as Loose | undefined;
      const zone = num(extra?.["zone"]);
      if (zone === undefined || zoneTagOf.get(zone) !== f.zoneTag) continue;
    }
    if (f.distinct) {
      const key = ref ?? `c${-o[1]}`;
      if (seen.has(key)) continue;
      seen.add(key);
    }
    n++;
  }
  return n;
}

/** İlerleme puanı (docs/24 §3.12 ara açılımlar): Emek Puanı toplamı + CP / 5 (aşağı yuvarlı). Oynadıkça artar; saatle değil (K15). */
export function progressOf(root: SaveRoot, island: number): number {
  return (root.inventory.effort?.total ?? 0) + Math.floor((root.islands[island]?.cp ?? 0) / 5);
}

function hasDefIx(list: unknown, root: SaveRoot, id: string): boolean {
  const ix = idIndex(root, id);
  return ix >= 0 && arr(list).includes(ix);
}

function evalNode(root: SaveRoot, content: ContentLookup, c: Condition, island: number, depth: number): boolean {
  if (depth > CONDITION_DEPTH_MAX) return false;
  switch (c.type) {
    case "all":
      return c.of.length > 0 && c.of.every((x) => evalNode(root, content, x, island, depth + 1));
    case "any":
      return c.of.some((x) => evalNode(root, content, x, island, depth + 1));
    case "not":
      return !evalNode(root, content, c.of, island, depth + 1);
    case "as_gte":
      return (root.islands[island]?.level ?? 0) >= c.value;
    case "building": {
      const b = buildingLevel(root, c.id);
      if (b.level < (c.level ?? 1)) return false;
      return c.spec === undefined || b.spec === c.spec;
    }
    case "research":
      return hasDefIx((root.research as Loose | undefined)?.["done"], root, c.id);
    case "recipe_owned":
      return hasDefIx(root.inventory.recipes, root, c.id);
    case "quest_done":
      return hasDefIx((root.quests as Loose | undefined)?.["done"], root, c.id);
    case "collection_page": {
      // Her `col.*` tanımı bir sayfadır; `pagesClaimed` sayfa kimliğinin idTable indeksini tutar
      // (systems/collection). `page` alanı şema uyumu için durur, okunmaz.
      const ix = idIndex(root, c.id);
      return ix >= 0 && arr((root.collections as Loose | undefined)?.["pagesClaimed"]).includes(ix);
    }
    case "affinity_gte": {
      const a = (root.character as Loose | undefined)?.["affinities"];
      const row = isObj(a) ? a[c.affinity] : undefined;
      return isObj(row) && (num(row["level"]) ?? 0) >= c.value;
    }
    case "parcels_gte":
      return (root.islands[island]?.parcels.length ?? 0) >= c.value;
    case "progress_gte":
      return progressOf(root, island) >= c.value;
    case "placed":
      return countPlaced(root, content, { id: c.id, tag: c.tag, zoneTag: c.zoneTag, skipBuildings: c.skipBuildings, skipGather: c.skipGather }, island) >= c.count;
    case "creations_gte": {
      // docs/47 Creation: yalnızca bitmiş eserler; parça sayısı `parts` dizisinden.
      const min = c.minParts ?? 0;
      const n = arr(root.creations).filter((x) => isObj(x) && x["state"] === "finished" && arr(x["parts"]).length >= min).length;
      return n >= c.value;
    }
    case "pet_owned": {
      const ix = idIndex(root, c.id);
      // docs/47 PetState: tür başına bir kayıt; dost olunca `owned`.
      return ix >= 0 && root.pets.some((p) => p.defIx === ix && p.owned);
    }
    case "entitlement": {
      const ix = idIndex(root, c.id);
      return ix >= 0 && root.wallet.entitlements.some((e) => e.id === ix);
    }
    case "flag":
      return root.player.flags[c.key] === true;
    case "day_phase":
      return dayPhaseOf(root) === c.phase;
    case "weather": {
      const w = root.meta.clock.weatherOverride ?? (root.world as Loose | undefined)?.["weather"];
      return typeof w === "string" && w === c.kind;
    }
    case "season": {
      const s = (root.world as Loose | undefined)?.["season"];
      return typeof s === "string" && s === c.season;
    }
    case "event_active": {
      // EventsState (systems/event): ETKİN örnek; `memory` ile ANI örnek de sayılır (anı zinciri).
      const ix = idIndex(root, c.id);
      const list = isObj(root.events) ? arr(root.events["instances"]) : [];
      return ix >= 0 && list.some((e) => isObj(e) && e["defIx"] === ix && (e["state"] === "active" || (c.memory === true && e["state"] === "memory")));
    }
    default:
      return false;
  }
}

/** `cond` sağlanıyor mu. Koşul yoksa (`undefined`) açık sayılır. */
export function evalCondition(root: SaveRoot, cond: Condition | undefined, content: ContentLookup, opts: EvalOptions = {}): boolean {
  if (!cond) return true;
  return evalNode(root, content, cond, opts.island ?? 0, 1);
}

/** Koşul ağacının derinliği (kök = 1); doğrulayıcı ve testler kullanır. */
export function conditionDepth(c: Condition): number {
  if (c.type === "all" || c.type === "any") return 1 + Math.max(0, ...c.of.map(conditionDepth));
  if (c.type === "not") return 1 + conditionDepth(c.of);
  return 1;
}
