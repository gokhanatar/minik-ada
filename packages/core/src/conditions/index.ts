import type { Condition, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../ports";
import { idIndex } from "../shared/id-table";

/**
 * Evaluator for the data-defined condition language (docs/47 §3.4). Pure predicate: no side effects, no counters.
 * Since systems do not import each other, shared reads live here; quests, buildings, NPCs and
 * the store share the same semantics.
 *
 * Branches whose systems are not written yet (collection, creation, world, event...) are read loosely
 * following the docs/47 shape: if the branch or field is missing the condition is `false` (no crash). Unknown types
 * and nodes beyond the depth limit also return `false` (docs/47 §5 "condition_unknown_type").
 */

/** Nesting depth of combinators (docs/47 §3.4: at most 3 levels including the root). */
export const CONDITION_DEPTH_MAX = 3;

export interface EvalOptions {
  /** Ada indeksi (1.0: 0). */
  island?: number;
}

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose => !!v && typeof v === "object" && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);

/** In-game phase (docs/08 §3.12): 40 min cycle; sunrise 5, day 18, sunset 5, night 12 min. */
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

/** Building level (0 if not built) and specialization. */
export function buildingLevel(root: SaveRoot, id: string): { level: number; spec?: string } {
  const ix = idIndex(root, id);
  if (ix < 0) return { level: 0 };
  const row = arr(root.buildings).find((b) => isObj(b) && b["defIx"] === ix) as Loose | undefined;
  if (!row) return { level: 0 };
  const spec = typeof row["spec"] === "string" ? row["spec"] : undefined;
  return { level: num(row["level"]) ?? 1, ...(spec !== undefined ? { spec } : {}) };
}

/** Levels of built buildings (by content ID). */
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
  /** The same definition is counted once. */
  distinct?: boolean | undefined;
  /** Counting building objects (a quest's "place" objective counts buildings via `build`). */
  skipBuildings?: boolean | undefined;
  /** Counting gatherable nature objects (decor with a `gather` field) (the tutorial's starting tree and rock). */
  skipGather?: boolean | undefined;
}

const tagsOf = (content: ContentLookup, id: string): readonly string[] => content.get<{ tags?: string[] }>(id)?.tags ?? [];

/**
 * Objects currently on the island (ref -> idTable -> content ID/tag). Creations (ref < 0)
 * are counted when there is no ID/tag filter. `zoneTag`: tag of the zone the object belongs to.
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

/** Progress score (docs/24 §3.12 intermediate unlocks): Effort Points total + CP / 5 (rounded down). Grows with play, not with time (K15). */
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
      // Every `col.*` definition is a page; `pagesClaimed` holds the idTable index of the page ID
      // (systems/collection). The `page` field stays for schema compatibility and is not read.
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
      // docs/47 Creation: finished works only; part count comes from the `parts` array.
      const min = c.minParts ?? 0;
      const n = arr(root.creations).filter((x) => isObj(x) && x["state"] === "finished" && arr(x["parts"]).length >= min).length;
      return n >= c.value;
    }
    case "pet_owned": {
      const ix = idIndex(root, c.id);
      // docs/47 PetState: one record per species; `owned` once befriended.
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
      // EventsState (systems/event): ACTIVE instance; with `memory` a MEMORY instance also counts (memory chain).
      const ix = idIndex(root, c.id);
      const list = isObj(root.events) ? arr(root.events["instances"]) : [];
      return ix >= 0 && list.some((e) => isObj(e) && e["defIx"] === ix && (e["state"] === "active" || (c.memory === true && e["state"] === "memory")));
    }
    default:
      return false;
  }
}

/** Whether `cond` holds. A missing condition (`undefined`) counts as unlocked. */
export function evalCondition(root: SaveRoot, cond: Condition | undefined, content: ContentLookup, opts: EvalOptions = {}): boolean {
  if (!cond) return true;
  return evalNode(root, content, cond, opts.island ?? 0, 1);
}

/** Depth of the condition tree (root = 1); used by the validator and tests. */
export function conditionDepth(c: Condition): number {
  if (c.type === "all" || c.type === "any") return 1 + Math.max(0, ...c.of.map(conditionDepth));
  if (c.type === "not") return 1 + conditionDepth(c.of);
  return 1;
}
