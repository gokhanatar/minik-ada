import type { SaveRoot } from "@minik/schema";
import { buildingLevel } from "../../conditions";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";
import { createRng, hash32 } from "../../shared/rng";

/**
 * Market readers (docs/24 §3.5, §3.10, §3.11; docs/11 Market row). Pure; writes no state.
 *
 * - Material -> Coins: per unit `ceil(v * g(AS) * 0.25)`; no quantity limit on selling (valve: low rate).
 * - Coins -> material: per unit `ceil(v * g(AS) * 2)`; shelf stock limited per cycle.
 * - Rotating merchant: `shelf` products per cycle, price `r5(80 * g(AS) * 2.5)`; purely cosmetic.
 * - The cycle turns with Effort Points, not time (K15): `floor(effort.total / 150)`.
 * - Pearls never convert into anything; the Market only buys/sells `res.*`.
 *
 * `g(AS) = 1.2^(AS-1) = 6^k / 5^k` is computed with integers (BigInt): no floating point in state and
 * rounding is platform-independent.
 */

export const SIKKE = "cur.soft.sikke_01";

export interface MarketRules {
  building: string;
  cycleEp: number;
  sell: { num: number; den: number };
  buy: { num: number; den: number };
  shelf: { common: number; rare: number; processed: number };
  rare: readonly string[];
  trader: { base: number; num: number; den: number; pool: readonly string[] };
}

export const DEFAULT_MARKET: MarketRules = {
  building: "bld.community.market_01",
  cycleEp: 150,
  sell: { num: 1, den: 4 },
  buy: { num: 2, den: 1 },
  shelf: { common: 20, rare: 6, processed: 10 },
  rare: ["res.raw.metal_01", "res.raw.crystal_01"],
  trader: { base: 80, num: 5, den: 2, pool: [] },
};

const posInt = (v: unknown, d: number) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : d);
const ratio = (v: unknown, d: { num: number; den: number }) => {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return { num: posInt(o["num"], d.num), den: posInt(o["den"], d.den) };
};
const strs = (v: unknown, d: readonly string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : d);

/** Content rule `market` (missing fields fall back to defaults). */
export function marketRules(content: ContentLookup): MarketRules {
  const r = content.rule<Record<string, unknown>>("market");
  if (!r) return DEFAULT_MARKET;
  const shelf = (r["shelf"] ?? {}) as Record<string, unknown>;
  const trader = (r["trader"] ?? {}) as Record<string, unknown>;
  const d = DEFAULT_MARKET;
  return {
    building: typeof r["building"] === "string" ? r["building"] : d.building,
    cycleEp: posInt(r["cycleEp"], d.cycleEp),
    sell: ratio(r["sell"], d.sell),
    buy: ratio(r["buy"], d.buy),
    shelf: { common: posInt(shelf["common"], d.shelf.common), rare: posInt(shelf["rare"], d.shelf.rare), processed: posInt(shelf["processed"], d.shelf.processed) },
    rare: strs(r["rare"], d.rare),
    trader: { base: posInt(trader["base"], d.trader.base), num: posInt(trader["num"], d.trader.num), den: posInt(trader["den"], d.trader.den), pool: strs(trader["pool"], d.trader.pool) },
  };
}

// --- fiyat -----------------------------------------------------------------------------

const asOf = (root: SaveRoot) => Math.max(1, root.islands[0]?.level ?? 1);
const big = BigInt;
const ceilDiv = (n: bigint, d: bigint) => (n + d - 1n) / d;
/** x * g(AS) * num / den, rounded up. */
function scaledCeil(x: number, as: number, num: number, den: number): number {
  const k = big(as - 1);
  return Number(ceilDiv(big(x) * 6n ** k * big(num), 5n ** k * big(den)));
}

export function sellUnit(content: ContentLookup, root: SaveRoot, resId: string, rules = marketRules(content)): number {
  const v = content.get<{ sellCoin?: number }>(resId)?.sellCoin ?? 0;
  return v > 0 ? scaledCeil(v, asOf(root), rules.sell.num, rules.sell.den) : 0;
}

export function buyUnit(content: ContentLookup, root: SaveRoot, resId: string, rules = marketRules(content)): number {
  const v = content.get<{ sellCoin?: number }>(resId)?.sellCoin ?? 0;
  return v > 0 ? scaledCeil(v, asOf(root), rules.buy.num, rules.buy.den) : 0;
}

/** `r5(base * num/den * g(AS))`: nearest multiple of 5 (half up). */
export function traderPrice(root: SaveRoot, rules: MarketRules): number {
  const k = big(asOf(root) - 1);
  const n = big(rules.trader.base * rules.trader.num) * 6n ** k;
  const d = big(rules.trader.den) * 5n ** k * 5n;
  return Number(((2n * n + d) / (2n * d)) * 5n);
}

// --- building and cycle ----------------------------------------------------------------------

interface LevelLike {
  unlocks?: { kind: string; key: string }[];
  capacity?: Record<string, number>;
}

export interface MarketAccess {
  level: number;
  sellRaw: boolean;
  sellProcessed: boolean;
  trader: boolean;
  order: boolean;
  /** Number of products on the merchant's shelf (docs/11: shelf 3 / 6 / 8 / 9). */
  shelf: number;
}

/** Actions unlocked by the Market level (unlocks accumulate across levels). */
export function marketAccess(root: SaveRoot, content: ContentLookup, rules = marketRules(content)): MarketAccess {
  const level = buildingLevel(root, rules.building).level;
  const levels = content.get<{ levels?: LevelLike[] }>(rules.building)?.levels ?? [];
  const keys = new Set<string>();
  let shelf = 0;
  let processed = false;
  for (let i = 0; i < Math.min(level, levels.length); i++) {
    const l = levels[i]!;
    for (const u of l.unlocks ?? []) if (u.kind === "action") keys.add(u.key);
    if (l.capacity?.["shelf"] !== undefined) shelf = l.capacity["shelf"];
    if ((l.capacity?.["sell.processed"] ?? 0) > 0) processed = true;
  }
  return { level, sellRaw: keys.has("sell_surplus"), sellProcessed: processed, trader: keys.has("buy_from_trader"), order: keys.has("place_order"), shelf };
}

/** Current cycle: turns with Effort Points (K15; not calendar days). */
export function marketCycleIx(root: SaveRoot, rules: MarketRules): number {
  return Math.floor((root.inventory.effort?.total ?? 0) / rules.cycleEp);
}

/** Amount bought in this cycle; if the saved cycle is stale the shelf counts as refreshed (unbought stock does not accumulate). */
export function boughtThisCycle(root: SaveRoot, rules: MarketRules, id: string): number {
  const mc = root.inventory.marketCycle;
  return mc.refreshIx === marketCycleIx(root, rules) ? (mc.bought[id] ?? 0) : 0;
}

export type ResourceClass = "common" | "rare" | "processed";

export function resourceClass(content: ContentLookup, rules: MarketRules, id: string): ResourceClass | null {
  if (!id.startsWith("res.")) return null;
  const c = content.get<{ class?: string }>(id)?.class;
  if (c === "processed") return "processed";
  if (c === "raw") return rules.rare.includes(id) ? "rare" : "common";
  return null;
}

/** Shelf amount (per cycle); `buyLimitPerCycle` from content wins if present. */
export function shelfQty(content: ContentLookup, rules: MarketRules, id: string): number {
  const own = content.get<{ buyLimitPerCycle?: number }>(id)?.buyLimitPerCycle;
  if (own !== undefined) return own;
  const cls = resourceClass(content, rules, id);
  return cls ? rules.shelf[cls] : 0;
}

export function stock(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  if (ix < 0) return 0;
  return (id.startsWith("cur.") ? root.wallet.currencies : root.inventory.materials)[String(ix)] ?? 0;
}

/** Storage cap (docs/24 §3.9; same rule as gather/crafting, systems do not import each other). */
export function storageCap(root: SaveRoot, content: ContentLookup, resId: string): number {
  const caps = content.get<{ caps?: number[] }>(resId)?.caps;
  if (!caps || caps.length === 0) return Number.MAX_SAFE_INTEGER;
  let level = 0;
  let bonus = 0;
  for (const b of root.buildings) {
    const cap = content.get<{ levels?: LevelLike[] }>(root.idTable[b.defIx] ?? "")?.levels?.[b.level - 1]?.capacity;
    if (!cap) continue;
    level = Math.max(level, cap["storage.level"] ?? 0);
    bonus += cap[`capBonus.${b.spec ?? ""}.${resId}`] ?? 0;
  }
  return caps[Math.min(level, caps.length - 1)]! + bonus;
}

// --- rotating merchant -----------------------------------------------------------------------

const TRADER_SALT = 0x4d4b5452;

export interface TraderItem {
  id: string;
  price: number;
  /** Bought in this cycle, or the recipe is already known. */
  sold: boolean;
}

const owned = (root: SaveRoot, id: string) => {
  const ix = idIndex(root, id);
  return ix >= 0 && root.inventory.recipes.includes(ix);
};

/**
 * The cycle's merchant shelf: `shelf` distinct products from the pool, picked with a deterministic generator
 * from the save seed + cycle index (every read in the same cycle gives the same shelf; the transaction counter is not consumed).
 * Buying does not change the shelf: a bought product shows as "sold" in place.
 */
export function traderOffer(root: SaveRoot, content: ContentLookup, rules = marketRules(content)): TraderItem[] {
  const acc = marketAccess(root, content, rules);
  if (!acc.trader || acc.shelf <= 0) return [];
  const pool = rules.trader.pool.filter((id) => content.get(id) !== undefined);
  const cycle = marketCycleIx(root, rules);
  const rng = createRng(hash32(root.meta.rng.seed, TRADER_SALT), cycle * 64);
  const bag = [...pool];
  const out: TraderItem[] = [];
  const price = traderPrice(root, rules);
  for (let i = 0; i < Math.min(acc.shelf, bag.length); i++) {
    const j = i + rng.int(bag.length - i);
    [bag[i], bag[j]] = [bag[j]!, bag[i]!];
    const id = bag[i]!;
    out.push({ id, price, sold: boughtThisCycle(root, rules, id) > 0 || owned(root, id) });
  }
  return out;
}

export interface ShelfRow {
  id: string;
  cls: ResourceClass;
  /** Remaining in this cycle. */
  left: number;
  buy: number;
  sell: number;
}

/** Material shelf for the UI (Market L3 "order"; selling from L1). */
export function marketShelf(root: SaveRoot, content: ContentLookup, rules = marketRules(content)): ShelfRow[] {
  const ids = content.withPrefix?.("res") ?? [];
  const out: ShelfRow[] = [];
  for (const id of ids) {
    const cls = resourceClass(content, rules, id);
    if (!cls) continue;
    out.push({ id, cls, left: Math.max(0, shelfQty(content, rules, id) - boughtThisCycle(root, rules, id)), buy: buyUnit(content, root, id, rules), sell: sellUnit(content, root, id, rules) });
  }
  return out;
}
