import type { Achievement, Collection, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";

/**
 * Island Notebook read helpers and selectors (docs/26 §3.1-3.6). Pure; uses no RNG or clock
 * (docs/26 §6.5 gambling check). The UI reads only these selectors.
 */

export type CollectionDef = Pick<Collection, "id" | "kind" | "entries" | "rewards" | "frozen"> & { dynamic?: "player_creations"; deprecated?: boolean };
export type AchievementDef = Pick<Achievement, "id" | "counter" | "tiers">;
type CollectionState = SaveRoot["collections"];

/** Content that can list (ContentDb fits structurally). */
export interface ContentCatalog extends ContentLookup {
  withPrefix(prefix: string): string[];
}

/** Target type -> entry prefix checked for "distinct" counts (docs/26 §3.6). */
export const DISTINCT_PREFIX: Readonly<Record<string, string>> = { place: "deco", craft: "rcp", build: "bld", discovery_find: "item.disc" };
/**
 * Keys counted as "distinct" that are not content IDs (photo subject, outfit slot, behavior,
 * part type, drawing): kept in the `collections.seen[type]` set. `creation_finish` + distinct = number of distinct
 * part types used in finished creations (Part Master).
 */
export const SEEN_SETS = ["creation_finish", "photo_take", "outfit_change", "behavior_attach", "drawing_make"] as const;
/** Event-driven ("how many times") counters; the reaction rule counts these. `creation_finish` is read from the portfolio, `unlock_parcel` from the island. */
export const EVENT_COUNTERS = ["npc_request_done", "creation_finish", "blueprint_save", "unlock_parcel"] as const;
/** (type, distinct) pairs whose counter can be produced today; the validator and the selector use the same table. */
export const SUPPORTED_COUNTERS: ReadonlySet<string> = new Set([
  ...Object.keys(DISTINCT_PREFIX).map((t) => `${t}:true`),
  ...SEEN_SETS.map((t) => `${t}:true`),
  ...EVENT_COUNTERS.map((t) => `${t}:false`),
]);
/** Portfolio milestone stamps (docs/26 §3.5; no reward). */
export const PORTFOLIO_STAMPS = [1, 5, 10, 25, 50] as const;

export interface CollectionView {
  found: number[];
  pagesClaimed: number[];
  achievements: Record<string, number>;
  counters: Record<string, number>;
  seen: Record<string, string[]>;
  portfolio: CollectionState["portfolio"];
}

/** Branch with defaults (an empty `{}` is a new game). */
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

/** Slot-bound IDs: a removed entry's slot is bound to its `remapTo` chain (docs/26 §3.8). */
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
  /** Number of marked slots. */
  found: number;
  /** Number of counted slots (a slot not in content is hidden and not counted, docs/26 §5). */
  total: number;
  complete: boolean;
  claimed: boolean;
  /** Whether the reward ribbon is live: complete, unclaimed, not a draft. */
  claimable: boolean;
  /** Whether each slot is marked (sticker in color / silhouette). */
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

/** Entries of claimed pages: their marks are not removed on undo (a completed page stays completed). */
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
  /** Claimed tier (0..3). */
  claimed: number;
  /** Tier whose threshold was reached (0..3). */
  reached: number;
  /** Next threshold; undefined if all are complete. */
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
  // The creation counter lives in the portfolio; a deleted creation does not decrement it (docs/26 §3.5). The parcel count is the island itself (retroactively fair).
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
  /** The single dot on the Notebook button (docs/26 §3.1: no dot inflation). */
  dot: boolean;
  /** Number of page rewards waiting to be claimed. */
  pages: number;
  /** Number of achievement tiers waiting to be claimed. */
  achievements: number;
}

/** Single source for the Notebook badge: claimable pages + claimable achievement tiers. */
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

/** Cover page ring: marked / total slots per category (drafts included). */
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

/** Creations portfolio (docs/26 §3.5): references, total completed and stamps reached. */
export function portfolio(root: SaveRoot): { uids: number[]; finished: number; stamps: number[] } {
  const p = stateOf(root).portfolio;
  const finished = p?.finished ?? 0;
  return { uids: p?.uids ?? [], finished, stamps: PORTFOLIO_STAMPS.filter((s) => finished >= s) };
}
