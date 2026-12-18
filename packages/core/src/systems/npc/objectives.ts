import type { Npc, NpcRequest, NpcStoryStep, Objective, Reward, SaveRoot } from "@minik/schema";
import type { Command } from "../../commands/types";
import { islandFootprints } from "../../pathing";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";
import { balanceOf, buildingOf, evalCondition, isPearl, islandLevel, recipeAvailable, recipeIsFree, SIKKE } from "./model";

/**
 * Request and story step evaluation (docs/20 §3.5–3.6). `state` objectives are measured from the island's
 * current state (retroactively fair, docs/27 §1-7); the counter of `event` objectives is in the request's
 * `progress` array and is fed by the quest reaction rules (docs/46 §3.5).
 */

type Near = NpcRequest["near"];
type Amount = { id: string; n: number };

export interface Requirement {
  objectives?: Objective[] | undefined;
  give?: Amount[] | undefined;
  near?: Near | undefined;
}

/** Objective types measurable in state mode; content validation uses this too. */
export const STATE_OBJECTIVES: ReadonlySet<Objective["type"]> = new Set(["place", "build", "upgrade", "research", "unlock_parcel"]);

const cheb = (a: readonly [number, number], b: readonly [number, number]) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

function nearFilter(root: SaveRoot, content: ContentLookup, near: Near, homeId: string | undefined, islandIx: number): ((cells: Array<[number, number]>) => boolean) | null {
  if (!near) return null;
  const island = root.islands[islandIx]!;
  if (near.kind === "shore") {
    // Sea = unopened parcel (terrain water is added once docs/17 lands).
    const open = new Set(island.parcels.map((p) => `${p.px},${p.pz}`));
    const sea = (cx: number, cz: number) => !open.has(`${Math.floor(cx / 8)},${Math.floor(cz / 8)}`);
    return (cells) => {
      for (const [cx, cz] of cells) {
        for (let dz = -near.within; dz <= near.within; dz++) for (let dx = -near.within; dx <= near.within; dx++) if (sea(cx + dx, cz + dz)) return true;
      }
      return false;
    };
  }
  // Near home: if the building is not on the island the condition is relaxed (so a story step always stays satisfiable).
  const home = buildingOf(root, homeId);
  const fp = home.uid === undefined ? undefined : islandFootprints(root, content, islandIx).find((f) => f.uid === home.uid);
  if (!fp) return null;
  return (cells) => cells.some((c) => fp.cells.some((h) => cheb(c, h) <= near.within));
}

/** Current progress of an objective (counter value). */
export function objectiveProgress(
  root: SaveRoot,
  content: ContentLookup,
  obj: Objective,
  opts: { near?: Near | undefined; homeId?: string | undefined; progress?: number | undefined; islandIx?: number },
): number {
  if (obj.mode === "event") return opts.progress ?? 0;
  const islandIx = opts.islandIx ?? 0;
  if (obj.where && !evalCondition(root, content, obj.where, islandIx)) return 0;
  switch (obj.type) {
    case "place": {
      const filter = nearFilter(root, content, opts.near, opts.homeId, islandIx);
      const seen = new Set<string>();
      let n = 0;
      for (const f of islandFootprints(root, content, islandIx)) {
        if (obj.id && f.ref !== obj.id) continue;
        if (obj.tag && !(content.get<{ tags?: string[] }>(f.ref)?.tags ?? []).includes(obj.tag)) continue;
        if (filter && !filter(f.cells)) continue;
        if (obj.distinct) {
          if (seen.has(f.ref)) continue;
          seen.add(f.ref);
        }
        n++;
      }
      return n;
    }
    case "build":
      return obj.id ? (buildingOf(root, obj.id).level > 0 ? obj.count : 0) : 0;
    case "upgrade":
      return obj.id ? buildingOf(root, obj.id).level : 0;
    case "research":
      return obj.id ? (root.research.done.includes(idIndex(root, obj.id)) ? obj.count : 0) : root.research.done.length;
    case "unlock_parcel":
      return root.islands[islandIx]?.parcels.length ?? 0;
    default:
      return 0;
  }
}

export interface Unmet {
  objectives: number[];
  give: string[];
}

/** Unmet objective indices and missing materials; if both are empty the requirement is satisfied. */
export function unmet(root: SaveRoot, content: ContentLookup, req: Requirement, opts: { homeId?: string | undefined; progress?: number[] | undefined; islandIx?: number }): Unmet {
  const out: Unmet = { objectives: [], give: [] };
  (req.objectives ?? []).forEach((o, i) => {
    const v = objectiveProgress(root, content, o, { near: req.near, homeId: opts.homeId, progress: opts.progress?.[i], islandIx: opts.islandIx ?? 0 });
    if (v < o.count) out.objectives.push(i);
  });
  for (const g of req.give ?? []) if (balanceOf(root, g.id) < g.n) out.give.push(g.id);
  return out;
}

export const isMet = (u: Unmet) => u.objectives.length === 0 && u.give.length === 0;

interface PlaceableLike {
  recipe?: string;
  free?: boolean;
  tags?: string[];
  spatial?: unknown;
}

function placeableAvailable(root: SaveRoot, content: ContentLookup, id: string): boolean {
  const d = content.get<PlaceableLike>(id);
  if (!d || !d.spatial) return false;
  return d.free === true || recipeAvailable(root, content, d.recipe);
}

/**
 * Satisfiability (docs/20 §3.5): the player has the recipe for the requested object (or it is open to everyone),
 * the requested material can be gathered on the island (raw) or is in stock. A request asking for something locked is never generated.
 */
export function requestFeasible(root: SaveRoot, content: ContentLookup, req: NpcRequest, islandIx = 0): boolean {
  if (req.minAs !== undefined && islandLevel(root, islandIx) < req.minAs) return false;
  if (!content.get(req.picture)) return false;
  for (const o of req.objectives) {
    if (o.mode === "state" && !STATE_OBJECTIVES.has(o.type)) return false;
    if (o.type !== "place") continue;
    if (o.id && !placeableAvailable(root, content, o.id)) return false;
    if (!o.id && o.tag) {
      const pic = content.get<PlaceableLike>(req.picture);
      if (!pic?.tags?.includes(o.tag) || !placeableAvailable(root, content, req.picture)) return false;
    }
  }
  for (const g of req.give ?? []) {
    const r = content.get<{ class?: string }>(g.id);
    if (!r) return false;
    if (r.class !== "raw" && balanceOf(root, g.id) < g.n) return false;
  }
  if (req.near?.kind === "shore" && (root.islands[islandIx]?.parcels.length ?? 0) === 0) return false;
  return true;
}

/** The definition's currently satisfiable requests (in content order). */
export function feasibleRequests(root: SaveRoot, content: ContentLookup, def: Npc, islandIx = 0): NpcRequest[] {
  return (def.requests ?? []).filter((r) => requestFeasible(root, content, r, islandIx));
}

/** Request reward base, slope and quadratic term (docs/20 §3.5, docs/24 §3.5); the economy simulator uses the same numbers. */
export const REQUEST_COIN = { base: 40, slope: 12, quad: 4, quadFrom: 10 } as const;

/** Request Coins reward (docs/20 §3.5): (40 + 12 x AS + 4 x max(0, AS - 10)^2) x multiplier, rounded to 5. */
export function coinReward(as: number, mulPct = 100): number {
  const over = Math.max(0, as - REQUEST_COIN.quadFrom);
  const base = REQUEST_COIN.base + REQUEST_COIN.slope * as + REQUEST_COIN.quad * over * over;
  return Math.max(5, Math.floor((base * mulPct + 250) / 500) * 5);
}

/**
 * Reward -> derived command. The owning system's command is produced (systems do not import
 * each other). A basic recipe open to everyone does not count as a reward (it is already open). NPC content uses only
 * the `NPC_REWARD_KINDS` types (testkit content check).
 */
export const NPC_REWARD_KINDS: ReadonlySet<Reward["kind"]> = new Set(["currency", "material", "recipe"]);

export function rewardCommands(root: SaveRoot, content: ContentLookup, rewards: readonly Reward[], reason: string): Command[] {
  const out: Command[] = [];
  for (const r of rewards) {
    switch (r.kind) {
      case "currency":
        out.push(isPearl(r.id) ? { type: "wallet.earnPearls", payload: { id: r.id, n: r.n, reason } } : { type: "economy.grant", payload: { id: r.id, n: r.n, reason } });
        break;
      case "material":
        out.push({ type: "economy.grant", payload: { id: r.id, n: r.n, reason } });
        break;
      case "recipe":
        if (!recipeIsFree(content, r.id) && !root.inventory.recipes.includes(idIndex(root, r.id))) out.push({ type: "inventory.grantRecipe", payload: { id: r.id } });
        break;
      default:
        // Reward type whose owner is not written yet (item, CP, cosmetic...): skipped so the request does not get stuck.
        break;
    }
  }
  return out;
}

export const coinCommand = (n: number, reason: string): Command => ({ type: "economy.grant", payload: { id: SIKKE, n, reason } });
export const spendCommands = (give: readonly Amount[] | undefined, reason: string): Command[] =>
  (give ?? []).map((g) => ({ type: "economy.spend", payload: { id: g.id, n: g.n, reason } }));

/** Gate of a story step: friendship, building level, completed requests, extra condition. */
export function storyGateOpen(root: SaveRoot, content: ContentLookup, def: Npc, step: NpcStoryStep, entry: { friendship: number; requestsDone: number }, islandIx = 0): boolean {
  const g = step.gate;
  if (g.friendship !== undefined && entry.friendship < g.friendship) return false;
  if (g.requests !== undefined && entry.requestsDone < g.requests) return false;
  if (g.homeLevel !== undefined && buildingOf(root, def.home).level < g.homeLevel) return false;
  if (g.condition && !evalCondition(root, content, g.condition, islandIx)) return false;
  return true;
}
