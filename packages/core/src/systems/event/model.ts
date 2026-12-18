import type { Currency, EventDef, EventInstance, EventsState, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";
import { lastEndedYear, r5g, windowYearAt, type EventDate } from "./calendar";

/**
 * Event model: branch reading/canonical writing, content scan, rate calculation (docs/28, docs/24 §3.10).
 */

export const SIKKE = "cur.soft.sikke_01";

/** Reads the saved branch, filling missing fields with defaults (old saves are `{}`). */
export interface EventsView {
  instances: EventInstance[];
  memory: number[];
  weekly: { done: string[] };
}

export function eventsOf(root: SaveRoot): EventsView {
  const e = (root.events ?? {}) as EventsState;
  return { instances: e.instances ?? [], memory: e.memory ?? [], weekly: { done: e.weekly?.done ?? [] } };
}

/** Canonical key order (schema order; the save encoder does not sort keys). */
function writeInstance(i: EventInstance): EventInstance {
  return {
    defIx: i.defIx,
    year: i.year,
    state: i.state,
    shop: [...i.shop].sort((a, b) => a - b),
    ...(i.placed !== undefined && i.placed.length > 0 ? { placed: [...i.placed] } : {}),
    converted: i.converted,
    ...(i.tokensConverted !== undefined ? { tokensConverted: i.tokensConverted } : {}),
    ...(i.hidden ? { hidden: true } : {}),
  };
}

export function withEvents(root: SaveRoot, patch: Partial<EventsView>): SaveRoot {
  const cur = eventsOf(root);
  const next = { ...cur, ...patch };
  const out: EventsState = {};
  if (next.instances.length > 0) out.instances = next.instances.map(writeInstance).sort((a, b) => a.defIx - b.defIx || a.year - b.year);
  if (next.memory.length > 0) out.memory = [...next.memory].sort((a, b) => a - b);
  if (next.weekly.done.length > 0) out.weekly = { done: [...next.weekly.done].sort() };
  return { ...root, events: out };
}

export function eventDef(content: ContentLookup, id: string): EventDef | undefined {
  const d = content.get<EventDef>(id);
  return d && typeof d.template === "string" ? d : undefined;
}

const indexCache = new WeakMap<ContentLookup, readonly string[]>();

/** All event definitions (sorted). Empty if the content does not support listing. */
export function eventIds(content: ContentLookup): readonly string[] {
  let ids = indexCache.get(content);
  if (!ids) {
    ids = content.withPrefix ? content.withPrefix("evt") : [];
    indexCache.set(content, ids);
  }
  return ids;
}

/** Bundled events (season/festival); excluding the weekly theme list. */
export const packageIds = (content: ContentLookup): string[] => eventIds(content).filter((id) => eventDef(content, id)?.template !== "creative_week");
/** Embedded weekly theme list (the first `creative_week` definition). */
export function weeklyDef(content: ContentLookup): EventDef | undefined {
  for (const id of eventIds(content)) {
    const d = eventDef(content, id);
    if (d?.template === "creative_week") return d;
  }
  return undefined;
}

export const islandLevel = (root: SaveRoot): number => root.islands[0]?.level ?? 1;

export function instancesOf(root: SaveRoot, id: string): EventInstance[] {
  const ix = idIndex(root, id);
  return ix < 0 ? [] : eventsOf(root).instances.filter((i) => i.defIx === ix);
}
export const activeInstance = (root: SaveRoot, id: string): EventInstance | undefined => instancesOf(root, id).find((i) => i.state === "active");
export const hasMemory = (root: SaveRoot, id: string): boolean => instancesOf(root, id).some((i) => i.state === "memory");

/** If the date is inside that year's window, the instance year to open (excluding the AS and repeat checks). */
export function openYear(def: EventDef, date: EventDate): number | null {
  if (!def.window) return null;
  const y = windowYearAt(def.window, date);
  return y !== null && y >= (def.firstYear ?? 0) ? y : null;
}

/** Year of the latest published instance that ended before the date (null if none). */
export function endedYear(def: EventDef, date: EventDate): number | null {
  if (!def.window) return null;
  const y = lastEndedYear(def.window, date);
  return y >= (def.firstYear ?? Number.MAX_SAFE_INTEGER) ? y : null;
}

export function tokenOf(content: ContentLookup, def: EventDef): Currency | undefined {
  return def.token ? content.get<Currency>(def.token.currency) : undefined;
}

/** Coins per token at the end: `r5(rate * g(AS))` (docs/24 §3.10; rate is the token's `convertOnExpire` field). */
export function tokenRate(root: SaveRoot, cur: Currency | undefined): { to: string; rate: number } {
  const c = cur?.convertOnExpire;
  return { to: c?.to ?? SIKKE, rate: r5g(islandLevel(root), c?.rateNum ?? 5, c?.rateDen ?? 1) };
}

/** Memory Shop Coins per token: `r5(rate * g(AS))` (docs/28 §3.8). */
export const memoryRate = (root: SaveRoot, def: EventDef): number => r5g(islandLevel(root), def.memoryShop?.rateNum ?? 8, def.memoryShop?.rateDen ?? 1);

export function balance(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  return ix < 0 ? 0 : root.wallet.currencies[String(ix)] ?? 0;
}

interface Placeable {
  recipe?: string;
}

export const recipeOf = (content: ContentLookup, item: string): string | undefined => content.get<Placeable>(item)?.recipe;

/** Product ownership: recipe learned (shop product = recipe + gift copy). */
export function owns(root: SaveRoot, content: ContentLookup, item: string): boolean {
  const r = recipeOf(content, item);
  if (!r) return false;
  const ix = idIndex(root, r);
  return ix >= 0 && root.inventory.recipes.includes(ix);
}

/** The event of a token currency (the token carries `expiresWithEvent` in content). */
export function eventOfToken(content: ContentLookup, currency: string): EventDef | undefined {
  const exp = content.get<Currency>(currency)?.expiresWithEvent;
  return exp ? eventDef(content, exp) : undefined;
}
