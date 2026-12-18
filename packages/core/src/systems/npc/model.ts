import type { Condition, Npc, NpcState, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";

/**
 * Shared helpers for the NPC system: constants, record lookup, condition evaluation (docs/47 §3.4).
 * Read-only; writes happen in command handlers.
 */

/** docs/20 §8 sabitleri. */
export const NPC_RULES = {
  /** Upper limit of simultaneously open requests. */
  maxOpen: 3,
  /** Request generation interval (action counter). By action, not by time (K15). */
  offerEvery: 12,
  /** Template repeat guard. */
  recent: 5,
  /** A recipe on every Nth request of a resident. */
  recipeEvery: 3,
  /** Effort Points for completing a request (docs/24 §3.8). */
  requestEp: 3,
  friendshipPerRequest: 1,
  friendshipPerStory: 2,
  friendshipMax: 9999,
  storySteps: 5,
} as const;

export const SIKKE = "cur.soft.sikke_01";
const PEARL_PREFIX = "cur.premium.";

/** Cap on the number of visitors on the island: determined by the island's appeal (AS) (docs/20 §3.1). */
export function visitorCap(as: number): number {
  if (as >= 25) return 4;
  if (as >= 18) return 3;
  if (as >= 12) return 2;
  if (as >= 6) return 1;
  return 0;
}

/**
 * Action counter (docs/12 §3.5). Until there is a separate counter system, the applied command sequence
 * (`meta.seq`) is used: it grows only with player/game commands and stops while the game sits idle.
 */
export const actionCounter = (root: SaveRoot): number => root.meta.seq;

export function npcDef(content: ContentLookup, id: string | undefined): Npc | undefined {
  if (!id || !id.startsWith("npc.")) return undefined;
  return content.get<Npc>(id);
}

export const defIdOf = (root: SaveRoot, e: NpcState): string | undefined => root.idTable[e.defIx];

/** NPC instance key: resident/anchor = definition ID; visitor = `kimlik#sıra` (ID#order). */
export function instanceKey(root: SaveRoot, e: NpcState): string {
  const id = defIdOf(root, e) ?? `?${e.defIx}`;
  return e.visit ? `${id}#${e.visit.seq}` : id;
}

/** The definition's anchor record (resident record or the unlock record of a visitor definition). */
export function anchorIndex(root: SaveRoot, defId: string): number {
  const ix = idIndex(root, defId);
  if (ix < 0) return -1;
  return root.npcs.findIndex((e) => e.defIx === ix && !e.visit);
}

export const openRequestCount = (root: SaveRoot): number => root.npcs.reduce((n, e) => n + (e.request ? 1 : 0), 0);
export const visitorCount = (root: SaveRoot): number => root.npcs.reduce((n, e) => n + (e.visit ? 1 : 0), 0);
export const lastOfferSeq = (root: SaveRoot): number => root.npcs.reduce((m, e) => Math.max(m, e.lastOfferSeq), 0);
export const islandLevel = (root: SaveRoot, islandIx = 0): number => root.islands[islandIx]?.level ?? 1;

export function requestIndex(root: SaveRoot, rid: number): number {
  return root.npcs.findIndex((e) => e.request?.rid === rid);
}

export function balanceOf(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  if (ix < 0) return 0;
  const table = id.startsWith("cur.") ? root.wallet.currencies : root.inventory.materials;
  return table[String(ix)] ?? 0;
}

export const isPearl = (id: string) => id.startsWith(PEARL_PREFIX);

interface BuildingRow {
  objectUid?: number;
  defIx?: number;
  level?: number;
  spec?: string;
}

/** The `buildings` branch is loose until the building system lands; the docs/47 §4.2.7 fields are read. */
function buildingRows(root: SaveRoot): BuildingRow[] {
  return (root.buildings as unknown as BuildingRow[]).filter((b) => b && typeof b === "object");
}

/** Whether the building is built, its level (0 if not) and the island object uid. */
export function buildingOf(root: SaveRoot, id: string | undefined): { level: number; uid?: number; spec?: string } {
  if (!id) return { level: 0 };
  const ix = idIndex(root, id);
  if (ix < 0) return { level: 0 };
  const row = buildingRows(root).find((b) => b.defIx === ix);
  if (!row) return { level: 0 };
  return {
    level: typeof row.level === "number" ? row.level : 1,
    ...(typeof row.objectUid === "number" ? { uid: row.objectUid } : {}),
    ...(typeof row.spec === "string" ? { spec: row.spec } : {}),
  };
}

/** In-game phase (docs/08 §3.12): sunrise 5, day 18, sunset 5, night 12 min. */
export type DayPhase = "sunrise" | "day" | "sunset" | "night";
export const DAY_MS = 40 * 60 * 1000;

export function phaseAt(cycleMs: number): DayPhase {
  const m = Math.floor((((cycleMs % DAY_MS) + DAY_MS) % DAY_MS) / 60000);
  if (m < 5) return "sunrise";
  if (m < 23) return "day";
  if (m < 28) return "sunset";
  return "night";
}

function countPlaced(root: SaveRoot, content: ContentLookup, islandIx: number, tag?: string, id?: string): number {
  const island = root.islands[islandIx];
  if (!island) return 0;
  let n = 0;
  for (const o of island.objects) {
    const ref = root.idTable[o[1]];
    if (!ref) continue;
    if (id && ref !== id) continue;
    if (tag && !(content.get<{ tags?: string[] }>(ref)?.tags ?? []).includes(tag)) continue;
    n++;
  }
  return n;
}

export { countPlaced };

/**
 * Condition evaluation (docs/47 §3.4): pure predicate. Types tied to branches whose systems do not exist yet
 * (weather, season, event, entitlement...) and unknown types return `false`; no crash.
 */
export function evalCondition(root: SaveRoot, content: ContentLookup, cond: Condition, islandIx = 0): boolean {
  switch (cond.type) {
    case "all":
      return cond.of.every((c) => evalCondition(root, content, c, islandIx));
    case "any":
      return cond.of.some((c) => evalCondition(root, content, c, islandIx));
    case "not":
      return !evalCondition(root, content, cond.of, islandIx);
    case "as_gte":
      return islandLevel(root, islandIx) >= cond.value;
    case "building": {
      const b = buildingOf(root, cond.id);
      if (b.level < (cond.level ?? 1)) return false;
      return cond.spec === undefined || b.spec === cond.spec;
    }
    case "research":
      return root.research.done.includes(idIndex(root, cond.id));
    case "recipe_owned":
      return root.inventory.recipes.includes(idIndex(root, cond.id));
    case "quest_done": {
      const done = (root.quests as { done?: unknown }).done;
      return Array.isArray(done) && done.includes(idIndex(root, cond.id));
    }
    case "parcels_gte":
      return (root.islands[islandIx]?.parcels.length ?? 0) >= cond.value;
    case "placed":
      return countPlaced(root, content, islandIx, cond.tag, cond.id) >= cond.count;
    case "flag":
      return root.player.flags[cond.key] === true;
    case "day_phase": {
      const override = root.meta.clock.phaseOverride;
      return (override ?? phaseAt(root.meta.clock.cycleMs)) === cond.phase;
    }
    default:
      return false;
  }
}

interface RecipeLike {
  origin?: string;
  unlock?: Condition;
}

/** Whether the player has the recipe or it is open to everyone (basic recipe, unlocked). */
export function recipeAvailable(root: SaveRoot, content: ContentLookup, rcpId: string | undefined): boolean {
  if (!rcpId) return false;
  const r = content.get<RecipeLike>(rcpId);
  if (!r) return false;
  if (root.inventory.recipes.includes(idIndex(root, rcpId))) return true;
  if (r.unlock) return evalCondition(root, content, r.unlock);
  return r.origin === "base";
}

/** Basic, unlocked recipe: already open to everyone, never given as a reward. */
export function recipeIsFree(content: ContentLookup, rcpId: string): boolean {
  const r = content.get<RecipeLike>(rcpId);
  return !!r && r.origin === "base" && !r.unlock;
}
