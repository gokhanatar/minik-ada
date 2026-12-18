import { QUEST_ACTIVE_MAX, type Npc, type Quest, type QuestEntry, type QuestState, type Reward, type SaveRoot } from "@minik/schema";
import type { Command } from "../../commands/types";
import { evalCondition } from "../../conditions";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";

/**
 * Quest model (docs/27 §3.2, docs/47 §4.1.9 / §4.2.11): state reading, canonical writing,
 * content scan, story link and reward -> derived command mapping.
 */

export const DAILY_OFFERS = 3;
/** Daily suggestions unlock at AS 6 (docs/27 §3.5). */
export const DAILY_MIN_AS = 6;
/** Automatic unlocking leaves room for daily suggestions (docs/47 QUEST_ACTIVE_MAX = 12). */
export const AUTO_ACTIVE_MAX = QUEST_ACTIVE_MAX - DAILY_OFFERS;

/** Reads the saved quest branch, filling missing fields with defaults (old saves are `{}`). */
export function questsOf(root: SaveRoot): QuestState {
  const q = (root.quests ?? {}) as Partial<QuestState>;
  return writeState({
    active: q.active ?? [],
    done: q.done ?? [],
    skipped: q.skipped ?? [],
    hidden: q.hidden ?? [],
    ...(q.pinned !== undefined ? { pinned: q.pinned } : {}),
    ...(q.daily !== undefined ? { daily: q.daily } : {}),
  });
}

/**
 * Canonical key order (schema order): the save encoder does not sort keys; objects are always built
 * in the same order so the state loaded from disk and the state in memory stay byte-identical.
 */
export function writeState(q: QuestState): QuestState {
  return {
    active: [...q.active].map(writeEntry).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    done: [...q.done].sort((a, b) => a - b),
    skipped: [...q.skipped].sort((a, b) => a - b),
    hidden: [...q.hidden].sort(),
    ...(q.pinned !== undefined ? { pinned: q.pinned } : {}),
    ...(q.daily !== undefined ? { daily: { day: q.daily.day, offers: [...q.daily.offers], taken: [...q.daily.taken] } } : {}),
  };
}

export function writeEntry(e: QuestEntry): QuestEntry {
  return {
    id: e.id,
    step: e.step,
    status: e.status,
    progress: [...e.progress],
    ...(e.seen !== undefined && e.seen.some((s) => s.length > 0) ? { seen: e.seen.map((s) => [...s]) } : {}),
    startedSeq: e.startedSeq,
    lastSeq: e.lastSeq,
    ...(e.daily ? { daily: true as const } : {}),
  };
}

export const withQuests = (root: SaveRoot, q: QuestState): SaveRoot => ({ ...root, quests: writeState(q) });

export const sameEntry = (a: QuestEntry | undefined, b: QuestEntry | undefined): boolean => JSON.stringify(a && writeEntry(a)) === JSON.stringify(b && writeEntry(b));

export function questDef(content: ContentLookup, id: string): Quest | undefined {
  const d = content.get<Quest>(id);
  return d && Array.isArray(d.steps) && d.steps.length > 0 ? d : undefined;
}

const indexCache = new WeakMap<ContentLookup, readonly string[]>();

/** All quest definitions (sorted). Empty if the content does not support listing: the quest system stays silent. */
export function questIds(content: ContentLookup): readonly string[] {
  let ids = indexCache.get(content);
  if (!ids) {
    ids = content.withPrefix ? content.withPrefix("qst") : [];
    indexCache.set(content, ids);
  }
  return ids;
}

export const isDone = (root: SaveRoot, q: QuestState, id: string): boolean => {
  const ix = idIndex(root, id);
  return ix >= 0 && q.done.includes(ix);
};

export const activeEntry = (q: QuestState, id: string): QuestEntry | undefined => q.active.find((e) => e.id === id);

/** Whether the quest can unlock: lock condition, repeat kind, not claimed and not active. */
export function unlockOk(root: SaveRoot, content: ContentLookup, def: Quest): boolean {
  return evalCondition(root, def.unlock, content);
}

/**
 * Story link (docs/20 §3.6, docs/27 §3.1): if an NPC story step is linked to this quest via its `quest` field,
 * the quest completes when the step is advanced on the NPC; the NPC gives the step's reward (the quest reward is empty).
 * Return value: the linked step index and whether it is complete; undefined if there is no link.
 */
export function storyBinding(root: SaveRoot, content: ContentLookup, def: Quest): { step: number; done: boolean } | undefined {
  if (!def.giver) return undefined;
  const npc = content.get<Npc>(def.giver);
  const step = npc?.story?.findIndex((s) => s.quest === def.id) ?? -1;
  if (step < 0) return undefined;
  const ix = idIndex(root, def.giver);
  const entry = ix < 0 ? undefined : root.npcs.find((e) => e.defIx === ix && !e.visit);
  return { step, done: !!entry && entry.storyStep > step };
}

const PEARL = /^cur\.premium\./;

/**
 * Reward -> derived command of the owning system (systems do not import each other).
 * Animal and Affinity XP rewards are skipped until their owners land; the content validator already
 * rejects them in quests (V-Q04).
 */
export function rewardCommands(rewards: readonly Reward[] | undefined, reason: string, island = 0): Command[] {
  const out: Command[] = [];
  for (const r of rewards ?? []) {
    switch (r.kind) {
      case "currency":
        out.push({ type: PEARL.test(r.id) ? "wallet.earnPearls" : "economy.grant", payload: { id: r.id, n: r.n, reason } });
        break;
      case "material":
        out.push({ type: "economy.grant", payload: { id: r.id, n: r.n, reason } });
        break;
      case "cp":
        out.push({ type: "progression.grantCp", payload: { n: r.n, island, reason } });
        break;
      case "recipe":
      case "item":
      case "cpart":
      case "emblem":
      case "card":
      case "pet":
        out.push({ type: "reward.grant", payload: { kind: r.kind, id: r.id } });
        break;
      default:
        break;
    }
  }
  return out;
}

/** Last step reward + quest reward (granted at claim). */
export function finalRewards(def: Quest): Reward[] {
  return [...(def.steps[def.steps.length - 1]!.rewards ?? []), ...def.rewards];
}
