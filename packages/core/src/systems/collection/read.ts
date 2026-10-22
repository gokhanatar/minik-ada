import type { Achievement, Collection, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";

/**
 * Ada Defteri okuma yardımcıları ve seçiciler (docs/26 §3.1-3.6). Saf; RNG ve saat kullanmaz
 * (docs/26 §6.5 kumar denetimi). UI yalnızca bu seçicileri okur.
 */

export type CollectionDef = Pick<Collection, "id" | "kind" | "entries" | "rewards" | "frozen"> & { dynamic?: "player_creations"; deprecated?: boolean };
export type AchievementDef = Pick<Achievement, "id" | "counter" | "tiers">;
type CollectionState = SaveRoot["collections"];

/** Liste verebilen içerik (ContentDb yapısal olarak uyar). */
export interface ContentCatalog extends ContentLookup {
  withPrefix(prefix: string): string[];
}

/** Hedef türü -> "farklı" sayımda bakılan girdi öneki (docs/26 §3.6). */
export const DISTINCT_PREFIX: Readonly<Record<string, string>> = { place: "deco", craft: "rcp", build: "bld", discovery_find: "item.disc" };
/**
 * "Farklı" sayılan ama içerik kimliği olmayan anahtarlar (fotoğraf konusu, kıyafet yuvası, davranış,
 * parça türü, çizim): `collections.seen[tür]` kümesinde tutulur. `creation_finish` + farklı = bitirilen
 * yaratımlarda kullanılan farklı parça türü sayısı (Parça Ustası).
 */
export const SEEN_SETS = ["creation_finish", "photo_take", "outfit_change", "behavior_attach", "drawing_make"] as const;
/** Olayla artan ("kaç kez") sayaçlar; tepki kuralı bunları sayar. `creation_finish` portfolyodan, `unlock_parcel` adadan okunur. */
export const EVENT_COUNTERS = ["npc_request_done", "creation_finish", "blueprint_save", "unlock_parcel"] as const;
/** Bugün sayacı üretilebilen (tür, farklı) çiftleri; doğrulayıcı ve seçici aynı tabloyu kullanır. */
export const SUPPORTED_COUNTERS: ReadonlySet<string> = new Set([
  ...Object.keys(DISTINCT_PREFIX).map((t) => `${t}:true`),
  ...SEEN_SETS.map((t) => `${t}:true`),
  ...EVENT_COUNTERS.map((t) => `${t}:false`),
]);
/** Portfolyo kilometre damgaları (docs/26 §3.5; ödülsüz). */
export const PORTFOLIO_STAMPS = [1, 5, 10, 25, 50] as const;

export interface CollectionView {
  found: number[];
  pagesClaimed: number[];
  achievements: Record<string, number>;
  counters: Record<string, number>;
  seen: Record<string, string[]>;
  portfolio: CollectionState["portfolio"];
}

/** Dal varsayılanlarla (boş `{}` yeni oyundur). */
export function stateOf(root: SaveRoot): CollectionView {
  const c = root.collections;
  return { found: c.found ?? [], pagesClaimed: c.pagesClaimed ?? [], achievements: c.achievements ?? {}, counters: c.counters ?? {}, seen: c.seen ?? {}, portfolio: c.portfolio };
}

export function pageDef(content: ContentLookup, id: string): CollectionDef | undefined {
  const d = id.startsWith("col.") ? content.get<CollectionDef>(id) : undefined;
  return d && Array.isArray(d.entries) ? d : undefined;
}

export function achievementDef(content: ContentLookup, id: string): AchievementDef | undefined {
  const d = id.startsWith("ach.") ? content.get<AchievementDef>(id) : undefined;
  return d && Array.isArray(d.tiers) && d.counter ? d : undefined;
}

export function foundIds(root: SaveRoot): Set<string> {
  const out = new Set<string>();
  for (const ix of stateOf(root).found) {
    const id = root.idTable[ix];
    if (id) out.add(id);
  }
  return out;
}

/** Yuvaya bağlı kimlikler: kaldırılmış girdinin yuvası `remapTo` zincirine bağlanır (docs/26 §3.8). */
function slotIds(content: ContentLookup, id: string): string[] | undefined {
  const out: string[] = [];
  let cur: string | undefined = id;
  for (let i = 0; cur && i < 5; i++) {
    const d: { deprecated?: boolean; remapTo?: { id: string } } | undefined = content.get(cur);
    if (!d) return out.length ? out : undefined;
    out.push(cur);
    cur = d.deprecated ? d.remapTo?.id : undefined;
  }
  return out;
}

export interface PageProgress {
  /** İşlenmiş yuva sayısı. */
  found: number;
  /** Sayılan yuva sayısı (içerikte olmayan yuva gizlenir ve sayılmaz, docs/26 §5). */
  total: number;
  complete: boolean;
  claimed: boolean;
  /** Ödül şeridi canlı mı: tamam, alınmamış, taslak değil. */
  claimable: boolean;
  /** Yuva başına işlenmiş mi (çıkartma renkli / silüet). */
  slots: { ref: string; found: boolean }[];
}

export function pageProgress(root: SaveRoot, content: ContentLookup, pageId: string, found = foundIds(root)): PageProgress | undefined {
  const def = pageDef(content, pageId);
  if (!def) return undefined;
  const ix = root.idTable.indexOf(pageId);
  const claimed = ix >= 0 && stateOf(root).pagesClaimed.includes(ix);
  if (def.dynamic === "player_creations") {
    const n = stateOf(root).portfolio?.uids.length ?? 0;
    return { found: n, total: n, complete: false, claimed: false, claimable: false, slots: [] };
  }
  const slots: PageProgress["slots"] = [];
  for (const e of def.entries) {
    const ids = slotIds(content, e.ref);
    if (!ids) continue;
    slots.push({ ref: e.ref, found: ids.some((x) => found.has(x)) });
  }
  const n = slots.filter((s) => s.found).length;
  const complete = slots.length > 0 && n === slots.length;
  return { found: n, total: slots.length, complete, claimed, claimable: complete && !claimed && def.frozen, slots };
}

/** Alınmış sayfaların girdileri: bu girdilerin işareti geri alda silinmez (tamamlanan sayfa tamamlanmış kalır). */
export function lockedEntries(root: SaveRoot, content: ContentLookup): Set<string> {
  const out = new Set<string>();
  for (const ix of stateOf(root).pagesClaimed) {
    const def = pageDef(content, root.idTable[ix] ?? "");
    for (const e of def?.entries ?? []) for (const x of slotIds(content, e.ref) ?? []) out.add(x);
  }
  return out;
}

export interface AchievementProgress {
  count: number;
  /** Alınmış kademe (0..3). */
  claimed: number;
  /** Eşiğine ulaşılmış kademe (0..3). */
  reached: number;
  /** Sonraki eşik; hepsi tamamsa undefined. */
  next: number | undefined;
}

export function achievementCount(root: SaveRoot, content: ContentLookup, def: AchievementDef, found = foundIds(root)): number {
  const { type, distinct, tag } = def.counter;
  const prefix = distinct ? DISTINCT_PREFIX[type] : undefined;
  if (prefix) {
    let n = 0;
    for (const id of found) {
      if (!id.startsWith(`${prefix}.`)) continue;
      if (tag && !(content.get<{ tags?: string[] }>(id)?.tags ?? []).includes(tag)) continue;
      n++;
    }
    return n;
  }
  if (distinct) return (SEEN_SETS as readonly string[]).includes(type) ? stateOf(root).seen[type]?.length ?? 0 : 0;
  // Yaratım sayacı portfolyodadır; silinen yaratım sayacı düşürmez (docs/26 §3.5). Parsel sayısı adanın kendisidir (geriye dönük adil).
  if (type === "creation_finish") return stateOf(root).portfolio?.finished ?? 0;
  if (type === "unlock_parcel") return root.islands[0]?.parcels.length ?? 0;
  return stateOf(root).counters[type] ?? 0;
}

export function achievementProgress(root: SaveRoot, content: ContentLookup, achId: string, found = foundIds(root)): AchievementProgress | undefined {
  const def = achievementDef(content, achId);
  if (!def) return undefined;
  const count = achievementCount(root, content, def, found);
  const ix = root.idTable.indexOf(achId);
  const claimed = ix >= 0 ? stateOf(root).achievements[String(ix)] ?? 0 : 0;
  const reached = def.tiers.filter((t) => count >= t.at).length;
  return { count, claimed, reached, next: def.tiers[reached]?.at };
}

export interface LedgerBadge {
  /** Defter düğmesindeki tek nokta (docs/26 §3.1: nokta enflasyonu yok). */
  dot: boolean;
  /** Alınmayı bekleyen sayfa ödülü sayısı. */
  pages: number;
  /** Alınmayı bekleyen başarım kademesi sayısı. */
  achievements: number;
}

/** Defter rozetinin tek kaynağı: alınabilir sayfa + alınabilir başarım kademesi. */
export function ledgerBadge(root: SaveRoot, content: ContentCatalog): LedgerBadge {
  const found = foundIds(root);
  let pages = 0;
  for (const id of content.withPrefix("col")) if (pageProgress(root, content, id, found)?.claimable) pages++;
  let achievements = 0;
  for (const id of content.withPrefix("ach")) {
    const p = achievementProgress(root, content, id, found);
    if (p) achievements += Math.max(0, p.reached - p.claimed);
  }
  return { dot: pages + achievements > 0, pages, achievements };
}

/** Kapak sayfası halkası: kategori başına işlenmiş / toplam yuva (taslaklar dahil). */
export function categoryRings(root: SaveRoot, content: ContentCatalog): Record<string, { found: number; total: number }> {
  const found = foundIds(root);
  const out: Record<string, { found: number; total: number }> = {};
  for (const id of content.withPrefix("col")) {
    const def = pageDef(content, id);
    const p = pageProgress(root, content, id, found);
    if (!def || !p || def.dynamic) continue;
    const r = (out[def.kind] ??= { found: 0, total: 0 });
    r.found += p.found;
    r.total += p.total;
  }
  return out;
}

/** Yaratımlar portfolyosu (docs/26 §3.5): başvurular, toplam tamamlanan ve ulaşılan damgalar. */
export function portfolio(root: SaveRoot): { uids: number[]; finished: number; stamps: number[] } {
  const p = stateOf(root).portfolio;
  const finished = p?.finished ?? 0;
  return { uids: p?.uids ?? [], finished, stamps: PORTFOLIO_STAMPS.filter((s) => finished >= s) };
}
