import { ContentId, QUEST_ACTIVE_MAX, QuestEntry, type Quest, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Reaction } from "../../commands/registry";
import type { Command, CommandHandler, Ctx, DomainEvent } from "../../commands/types";
import { reject } from "../../commands/types";
import { evalCondition } from "../../conditions";
import { internId } from "../../shared/id-table";
import { createRng, hash32 } from "../../shared/rng";
import {
  activeEntry,
  AUTO_ACTIVE_MAX,
  DAILY_MIN_AS,
  DAILY_OFFERS,
  finalRewards,
  isDone,
  questDef,
  questIds,
  questsOf,
  rewardCommands,
  sameEntry,
  withQuests,
} from "./model";
import { advanceEntry, freshEntry } from "./objectives";

/**
 * Quest system (docs/27, docs/47 §4.1.9 / §4.2.11, docs/46 §3.5). Flow:
 * LOCKED -> (unlock) ACTIVE [onStart rewards] -> (objectives) AWAITING_CLAIM -> (tap) CLAIMED.
 * Unlocking and progress are derived only from the reaction rule (`questReaction`); player commands
 * are claim, skip, pin, hide and daily suggestions. No timers/streaks (K15).
 *
 * Inverse commands use raw (`raw`) mode: undo/redo does not re-derive rewards; their own
 * inverse commands carry them (the placement `mode: "undo"` idiom).
 */

const Ids = z.array(ContentId).min(1).max(QUEST_ACTIVE_MAX);

const Activate = z.object({ quests: Ids });
type Activate = z.infer<typeof Activate>;

const Progress = z.object({
  set: z.array(QuestEntry).max(QUEST_ACTIVE_MAX).default([]),
  drop: z.array(ContentId).max(QUEST_ACTIVE_MAX).default([]),
  raw: z.boolean().default(false),
});
type Progress = z.infer<typeof Progress>;

const One = z.object({ quest: ContentId });
type One = z.infer<typeof One>;
const Pin = z.object({ quest: ContentId.nullable() });
type Pin = z.infer<typeof Pin>;
const Hide = z.object({ quest: ContentId, hidden: z.boolean() });
type Hide = z.infer<typeof Hide>;
const Refresh = z.object({});
type Refresh = z.infer<typeof Refresh>;

const txSeq = (root: SaveRoot) => root.meta.seq + 1;

function stepCompleted(old: QuestEntry | undefined, next: QuestEntry): boolean {
  return !!old && (next.step > old.step || (next.status === "claimable" && old.status !== "claimable"));
}

// ---------------------------------------------------------------------------------------------
// Derived commands (produced by the reaction rule).

export const questActivate: CommandHandler<Activate> = {
  type: "quest.activate",
  schema: Activate,
  undoable: true,
  important: false,
  validate(root, p, ctx) {
    const q = questsOf(root);
    if (new Set(p.quests).size !== p.quests.length) return reject("duplicate_quest");
    if (q.active.length + p.quests.length > QUEST_ACTIVE_MAX) return reject("active_full", String(QUEST_ACTIVE_MAX));
    for (const id of p.quests) {
      const def = questDef(ctx.content, id);
      if (!def) return reject("unknown_quest", id);
      if (def.repeat === "pool") return reject("pool_quest", id);
      if (activeEntry(q, id)) return reject("already_active", id);
      if (isDone(root, q, id)) return reject("already_done", id);
      if (!evalCondition(root, def.unlock, ctx.content)) return reject("locked", id);
    }
    return null;
  },
  apply(root, p, ctx) {
    const q = questsOf(root);
    const seq = txSeq(root);
    const defs = p.quests.map((id) => questDef(ctx.content, id)!);
    const entries = defs.map((d) => freshEntry(root, ctx.content, d, seq));
    const events: DomainEvent[] = [];
    entries.forEach((e, i) => {
      events.push({ type: "quest.activated", data: { quest: e.id, kind: defs[i]!.kind } });
      if (e.status === "claimable") events.push({ type: "quest.completed", data: { quest: e.id } });
    });
    return {
      root: withQuests(root, { ...q, active: [...q.active, ...entries] }),
      events,
      inverse: [{ type: "quest.progress", payload: { set: [], drop: p.quests, raw: true } }],
      derived: defs.flatMap((d) => rewardCommands(d.onStart, d.id)),
    };
  },
};

export const questProgress: CommandHandler<Progress> = {
  type: "quest.progress",
  schema: Progress,
  undoable: true,
  important: false,
  validate(root, p, ctx) {
    const q = questsOf(root);
    const ids = [...p.set.map((e) => e.id), ...p.drop];
    if (new Set(ids).size !== ids.length) return reject("duplicate_quest");
    if (p.raw) return null;
    for (const e of p.set) {
      const def = questDef(ctx.content, e.id);
      if (!def) return reject("unknown_quest", e.id);
      if (!activeEntry(q, e.id)) return reject("not_active", e.id);
      if (e.step >= def.steps.length) return reject("bad_step", e.id);
    }
    return null;
  },
  apply(root, p, ctx) {
    const q = questsOf(root);
    const before = new Map(q.active.map((e) => [e.id, e]));
    const setIds = new Set(p.set.map((e) => e.id));
    const dropIds = new Set(p.drop);
    const active = [...q.active.filter((e) => !setIds.has(e.id) && !dropIds.has(e.id)), ...p.set];
    const events: DomainEvent[] = [];
    const derived: Command[] = [];
    for (const e of p.set) {
      const old = before.get(e.id);
      if (sameEntry(old, e)) continue;
      events.push({ type: "quest.progressed", data: { quest: e.id, step: e.step, progress: [...e.progress] } });
      if (p.raw || !old) continue;
      if (stepCompleted(old, e)) events.push({ type: "quest.stepCompleted", data: { quest: e.id, step: old.step } });
      if (e.status === "claimable" && old.status !== "claimable") events.push({ type: "quest.completed", data: { quest: e.id } });
      // Intermediate step rewards when the step ends; the last step's at claim time (finalRewards).
      const def = questDef(ctx.content, e.id)!;
      const last = def.steps.length - 1;
      for (let s = old.step; s < Math.min(e.step, last); s++) derived.push(...rewardCommands(def.steps[s]!.rewards, def.id));
    }
    const inverse: Progress = {
      set: [...[...setIds, ...dropIds].map((id) => before.get(id)).filter((e): e is QuestEntry => !!e)],
      drop: p.set.filter((e) => !before.has(e.id)).map((e) => e.id),
      raw: true,
    };
    return { root: withQuests(root, { ...q, active }), events, inverse: [{ type: "quest.progress", payload: inverse }], derived };
  },
};

// ---------------------------------------------------------------------------------------------
// Player commands.

function closeQuest(root: SaveRoot, def: Quest, entry: QuestEntry, skipped: boolean): SaveRoot {
  const q = questsOf(root);
  let r = root;
  let done = q.done;
  let skippedList = q.skipped;
  if (!entry.daily) {
    const t = internId(r, def.id);
    r = t.root;
    done = [...done, t.ix];
    if (skipped) skippedList = [...skippedList, t.ix];
  }
  const { pinned, ...rest } = q;
  return withQuests(r, {
    ...rest,
    active: q.active.filter((e) => e.id !== def.id),
    done,
    skipped: skippedList,
    hidden: q.hidden.filter((h) => h !== def.id),
    ...(pinned !== undefined && pinned !== def.id ? { pinned } : {}),
  });
}

/** Reward claim (docs/27 §3.2 ClaimQuestCommand): idempotent, not undoable (docs/46 §3.3). */
export const questClaim: CommandHandler<One> = {
  type: "quest.claim",
  schema: One,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const def = questDef(ctx.content, p.quest);
    if (!def) return reject("unknown_quest", p.quest);
    const e = activeEntry(questsOf(root), p.quest);
    if (!e) return reject(isDone(root, questsOf(root), p.quest) ? "already_claimed" : "not_active", p.quest);
    if (e.status !== "claimable") return reject("not_claimable", p.quest);
    return null;
  },
  apply(root, p, ctx) {
    const def = questDef(ctx.content, p.quest)!;
    const e = activeEntry(questsOf(root), p.quest)!;
    return {
      root: closeQuest(root, def, e, false),
      events: [{ type: "quest.claimed", data: { quest: def.id, kind: def.kind, skipped: false } }],
      inverse: [],
      derived: rewardCommands(finalRewards(def), def.id),
    };
  },
};

/** Tutorial "Geç" ("Skip", docs/27 §3.8): the remaining step rewards and the claim reward are still granted. */
export const questSkip: CommandHandler<One> = {
  type: "quest.skip",
  schema: One,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const def = questDef(ctx.content, p.quest);
    if (!def) return reject("unknown_quest", p.quest);
    if (!def.skippable) return reject("not_skippable", p.quest);
    if (!activeEntry(questsOf(root), p.quest)) return reject("not_active", p.quest);
    return null;
  },
  apply(root, p, ctx) {
    const def = questDef(ctx.content, p.quest)!;
    const e = activeEntry(questsOf(root), p.quest)!;
    const last = def.steps.length - 1;
    const rewards = [...def.steps.slice(e.step, last).flatMap((s) => s.rewards ?? []), ...finalRewards(def)];
    return {
      root: closeQuest(root, def, e, true),
      events: [{ type: "quest.claimed", data: { quest: def.id, kind: def.kind, skipped: true } }],
      inverse: [],
      derived: rewardCommands(e.status === "claimable" ? finalRewards(def) : rewards, def.id),
    };
  },
};

export const questPin: CommandHandler<Pin> = {
  type: "quest.pin",
  schema: Pin,
  undoable: false,
  important: false,
  validate(root, p) {
    if (p.quest !== null && !activeEntry(questsOf(root), p.quest)) return reject("not_active", p.quest);
    return null;
  },
  apply(root, p) {
    const { pinned: _old, ...rest } = questsOf(root);
    return { root: withQuests(root, { ...rest, ...(p.quest !== null ? { pinned: p.quest } : {}) }), events: [{ type: "quest.pinned", data: { quest: p.quest } }], inverse: [] };
  },
};

/** Hide/show (docs/27 §3.1): only creative suggestions and dailies; a hidden quest keeps progressing. */
export const questHide: CommandHandler<Hide> = {
  type: "quest.hide",
  schema: Hide,
  undoable: false,
  important: false,
  validate(_root, p, ctx) {
    const def = questDef(ctx.content, p.quest);
    if (!def) return reject("unknown_quest", p.quest);
    if (def.kind !== "creative" && def.kind !== "daily") return reject("not_hideable", p.quest);
    return null;
  },
  apply(root, p) {
    const q = questsOf(root);
    const hidden = q.hidden.filter((h) => h !== p.quest);
    if (p.hidden) hidden.push(p.quest);
    const { pinned, ...rest } = q;
    const keepPin = pinned !== undefined && !(p.hidden && pinned === p.quest);
    return {
      root: withQuests(root, { ...rest, hidden, ...(keepPin ? { pinned } : {}) }),
      events: [{ type: "quest.hidden", data: { quest: p.quest, hidden: p.hidden } }],
      inverse: [],
    };
  },
};

/** 32-bit seed from the player ID (FNV-1a); daily suggestions are determined by `hash(playerId, day)`. */
function playerSeed(playerId: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < playerId.length; i++) h = Math.imul(h ^ playerId.charCodeAt(i), 0x01000193) >>> 0;
  return h >>> 0;
}

/** Daily suggestion candidates: pool quests, unlocked; category = type of the first objective. */
export function dailyOffers(root: SaveRoot, ctx: Pick<Ctx, "content">, day: number): string[] {
  const pool = questIds(ctx.content)
    .map((id) => questDef(ctx.content, id))
    .filter((d): d is Quest => !!d && d.repeat === "pool" && evalCondition(root, d.unlock, ctx.content));
  const rng = createRng(hash32(playerSeed(root.meta.playerId), day), 0);
  const order = [...pool];
  for (let i = order.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const cats = new Set<string>();
  const out: string[] = [];
  for (const d of order) {
    const cat = d.steps[0]!.objectives[0]!.type;
    if (cats.has(cat)) continue;
    cats.add(cat);
    out.push(d.id);
    if (out.length === DAILY_OFFERS) break;
  }
  return out;
}

/**
 * Daily "3 suggestions, if you like" (docs/27 §3.5): no timer; if the in-game day counter
 * (`meta.clock.dayCount`) changed, the client sends it at session start. Yesterday's suggestions that were not taken
 * or not finished are silently removed (they do not pile up); ones awaiting a reward stay (no loss).
 */
export const questRefreshDaily: CommandHandler<Refresh> = {
  type: "quest.refreshDaily",
  schema: Refresh,
  undoable: false,
  important: false,
  validate(root) {
    if ((root.islands[0]?.level ?? 0) < DAILY_MIN_AS) return reject("locked", String(DAILY_MIN_AS));
    if (questsOf(root).daily?.day === root.meta.clock.dayCount) return reject("same_day");
    return null;
  },
  apply(root, _p, ctx) {
    const q = questsOf(root);
    const day = root.meta.clock.dayCount;
    const offers = dailyOffers(root, ctx, day);
    const active = q.active.filter((e) => !e.daily || e.status === "claimable");
    return {
      root: withQuests(root, { ...q, active, daily: { day, offers, taken: [] } }),
      events: [{ type: "quest.dailyRefreshed", data: { day, offers } }],
      inverse: [],
    };
  },
};

export const questTakeDaily: CommandHandler<One> = {
  type: "quest.takeDaily",
  schema: One,
  undoable: false,
  important: false,
  validate(root, p, ctx) {
    const q = questsOf(root);
    if (!q.daily?.offers.includes(p.quest)) return reject("not_offered", p.quest);
    if (q.daily.taken.includes(p.quest) || activeEntry(q, p.quest)) return reject("already_taken", p.quest);
    if (!questDef(ctx.content, p.quest)) return reject("unknown_quest", p.quest);
    if (q.active.length >= QUEST_ACTIVE_MAX) return reject("active_full", String(QUEST_ACTIVE_MAX));
    return null;
  },
  apply(root, p, ctx) {
    const q = questsOf(root);
    const def = questDef(ctx.content, p.quest)!;
    const e = freshEntry(root, ctx.content, def, txSeq(root), true);
    const daily = q.daily!;
    return {
      root: withQuests(root, { ...q, active: [...q.active, e], daily: { ...daily, taken: [...daily.taken, p.quest] } }),
      events: [{ type: "quest.activated", data: { quest: e.id, kind: def.kind } }],
      inverse: [],
      derived: rewardCommands(def.onStart, def.id),
    };
  },
};

// ---------------------------------------------------------------------------------------------
// Reaction rule.

/**
 * Quest progress and new unlocks from the transaction's events (docs/46 §3.5). Pure and deterministic:
 * on replay the save holds only the root command, and this rule produces the same derived commands.
 * Returns at most two commands (budget-friendly): a batched `quest.progress` and a batched `quest.activate`.
 */
export const questReaction: Reaction = (root, events, ctx) => {
  const ids = questIds(ctx.content);
  if (ids.length === 0) return [];
  // Clock sync (world.sync) does not change game state: quest unlocks/progress wait for the next transaction.
  if (events.length > 0 && events.every((e) => e.type.startsWith("world."))) return [];
  const q = questsOf(root);
  const seq = txSeq(root);
  const set: QuestEntry[] = [];
  for (const e of q.active) {
    const def = questDef(ctx.content, e.id);
    if (!def) continue;
    const next = advanceEntry(root, ctx.content, def, e, events, seq);
    if (!sameEntry(next, e)) set.push(next);
  }
  const out: Command[] = [];
  if (set.length > 0) out.push({ type: "quest.progress", payload: { set } });

  const slots = AUTO_ACTIVE_MAX - q.active.filter((e) => !e.daily).length;
  if (slots > 0) {
    const ready: Quest[] = [];
    for (const id of ids) {
      if (activeEntry(q, id) || isDone(root, q, id)) continue;
      const def = questDef(ctx.content, id);
      if (!def || def.repeat === "pool") continue;
      if (evalCondition(root, def.unlock, ctx.content)) ready.push(def);
    }
    ready.sort((a, b) => b.priority - a.priority || (a.id < b.id ? -1 : 1));
    const take = ready.slice(0, Math.min(slots, QUEST_ACTIVE_MAX - q.active.length));
    if (take.length > 0) out.push({ type: "quest.activate", payload: { quests: take.map((d) => d.id) } });
  }
  return out;
};

export const questHandlers = [questActivate, questProgress, questClaim, questSkip, questPin, questHide, questRefreshDaily, questTakeDaily];
export const questReactions: readonly Reaction[] = [questReaction];

export { selectHudQuest, questView, type HudQuest, type QuestView } from "./selectors";
export { OBJECTIVE_EVENT_MAP, STATE_OBJECTIVE_TYPES } from "./objectives";
export { AUTO_ACTIVE_MAX, DAILY_MIN_AS, DAILY_OFFERS, questsOf } from "./model";
