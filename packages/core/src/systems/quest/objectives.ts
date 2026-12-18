import type { Objective, Quest, QuestEntry, SaveRoot } from "@minik/schema";
import type { DomainEvent } from "../../commands/types";
import { buildingLevel, buildingLevels, countPlaced, evalCondition } from "../../conditions";
import type { ContentLookup } from "../../ports";
import { storyBinding } from "./model";

/**
 * Objective progress (docs/47 §3.4, docs/27 §3.6): `event` objectives count events after the quest
 * becomes active (counter `progress`, `seen` for distinct counting); `state` objectives are measured from the
 * island's current state (retroactively fair). The reducer is pure; the reaction rule calls it with each
 * transaction's events.
 */

/** A single count read from an event: `key` is the filter/distinctness key (usually a content ID). */
export interface Hit {
  key: string;
  n: number;
  /** Island object: the same object counts once (moving/bringing back does not count again). */
  uid?: number;
}

type Data = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const pos = (v: unknown, d = 1): number => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : d);
const one = (key: unknown): Hit[] => [{ key: str(key), n: 1 }];

/**
 * Objective type -> listened event(s) and the count from the event data (docs/46 §3.5 "ReactionRule").
 * Emitted today: island.objectPlaced/objectsRemoved, craft.done, gather.collected,
 * building.built/upgraded, research.unlocked, life.activityDone, npc.requestCompleted,
 * economy.granted/spent, island.parcelUnlocked, island.discoveryFound, creation.finished,
 * blueprint.saved. The others are a CONTRACT for the agent writing the relevant system: the event name and
 * data shape must be emitted as below (field names exactly).
 */
export const OBJECTIVE_EVENT_MAP: Readonly<Record<Objective["type"], { events: readonly string[]; read: (d: Data) => Hit[]; contract: string }>> = {
  place: {
    events: ["island.objectPlaced"],
    // A building is also an island object; the `build` objective counts it.
    read: (d) => (str(d["ref"]).startsWith("bld.") ? [] : [{ key: str(d["ref"]), n: 1, uid: pos(d["uid"], 0) }]),
    contract: "{uid, ref, island}",
  },
  remove_to_storage: {
    events: ["island.objectsRemoved"],
    // At event time the removed object's definition is no longer on the island: unfiltered counting only.
    read: (d) => (d["mode"] === "store" && Array.isArray(d["uids"]) ? d["uids"].map(() => ({ key: "", n: 1 })) : []),
    contract: "{uids, island, mode}",
  },
  craft: { events: ["craft.done"], read: (d) => [{ key: str(d["recipe"]), n: pos(d["qty"]) }], contract: "{recipe, qty}" },
  gather: { events: ["gather.collected"], read: (d) => [{ key: str(d["res"]), n: pos(d["n"]) }], contract: "{uid, res, n}" },
  build: { events: ["building.built"], read: (d) => one(d["id"]), contract: "{id, uid, level}" },
  upgrade: { events: ["building.upgraded"], read: (d) => one(d["id"]), contract: "{id, level}" },
  unlock_parcel: { events: ["island.parcelUnlocked"], read: () => one(""), contract: "{island, px, pz, order}" },
  research: { events: ["research.unlocked"], read: (d) => one(d["id"]), contract: "{id, branch, tier}" },
  creation_finish: { events: ["creation.finished"], read: () => one(""), contract: "{creation: uid, rev}" },
  creation_place: { events: ["creation.placed"], read: () => one(""), contract: "{creation: uid, uid, island}" },
  blueprint_save: { events: ["blueprint.saved"], read: () => one(""), contract: "{blueprint: uid}" },
  blueprint_build: { events: ["blueprint.built"], read: () => one(""), contract: "{blueprint: uid, island}" },
  photo_take: { events: ["photo.taken"], read: () => one(""), contract: "{subjects: string[]}" },
  share_card: { events: ["sharecard.created"], read: () => one(""), contract: "{}" },
  outfit_change: { events: ["character.changed"], read: (d) => one(d["slot"]), contract: "{slot}" },
  activity_do: { events: ["life.activityDone"], read: (d) => one(d["activity"]), contract: "{uid, point, activity, ilham}" },
  npc_request_done: { events: ["npc.requestCompleted"], read: (d) => one(d["def"]), contract: "{npc, def, rid, id, coin}" },
  pet_interact: { events: ["pet.interacted"], read: (d) => one(d["pet"]), contract: "{pet}" },
  discovery_find: { events: ["island.discoveryFound"], read: (d) => one(d["kind"]), contract: "{island, px, pz, kind, order}" },
  paint_terrain: { events: ["terrain.painted"], read: (d) => [{ key: str(d["paint"]), n: pos(d["cells"]) }], contract: "{paint, cells, island}" },
  zone_label: { events: ["zone.labelled"], read: (d) => one(d["tag"]), contract: "{zone: uid, tag}" },
  drawing_make: { events: ["drawing.saved"], read: () => one(""), contract: "{drawing: uid}" },
  behavior_attach: { events: ["creation.behaviorAttached"], read: (d) => one(d["behavior"]), contract: "{creation: uid, behavior}" },
  visit_island: { events: ["visit.ended"], read: (d) => one(d["sample"]), contract: "{sample?}" },
  sell: { events: ["market.sold"], read: (d) => [{ key: str(d["id"]), n: pos(d["n"]) }], contract: "{id, n}" },
  spend: { events: ["economy.spent"], read: (d) => [{ key: str(d["id"]), n: pos(d["n"]) }], contract: "{id, n}" },
  earn: { events: ["economy.granted"], read: (d) => [{ key: str(d["id"]), n: pos(d["n"]) }], contract: "{id, n}" },
  // Minigame round (docs/27 §3.6): no score threshold; the key is the game name ("fishing" | "rhythm").
  minigame_play: { events: ["minigame.finished"], read: (d) => one(d["game"]), contract: "{game, kind, uid}" },
};

/** Objective types measurable in state mode (the validator uses them too). */
export const STATE_OBJECTIVE_TYPES: ReadonlySet<Objective["type"]> = new Set(["place", "build", "upgrade", "research", "unlock_parcel"]);

/** Definition tags when filtering the key by tag; for crafting the output's tags count too. */
function tagMatch(content: ContentLookup, obj: Objective, key: string): boolean {
  if (!obj.tag) return true;
  // Activity and outfit slot keys are not content IDs: the tag matches the key itself.
  if (obj.type === "activity_do" || obj.type === "outfit_change" || obj.type === "zone_label" || obj.type === "behavior_attach" || obj.type === "paint_terrain" || obj.type === "minigame_play") return key === obj.tag;
  const d = content.get<{ tags?: string[]; output?: { id?: string } }>(key);
  if (d?.tags?.includes(obj.tag)) return true;
  const out = obj.type === "craft" && d?.output?.id ? content.get<{ tags?: string[] }>(d.output.id) : undefined;
  return !!out?.tags?.includes(obj.tag);
}

/** Current value of a state objective (docs/47 §3.4 `mode: "state"`). */
export function stateCount(root: SaveRoot, content: ContentLookup, obj: Objective, island = 0): number {
  switch (obj.type) {
    case "place":
      return countPlaced(root, content, { id: obj.id, tag: obj.tag, distinct: obj.distinct, skipBuildings: true }, island);
    case "build":
      // With an ID: 1 if built; without an ID: number of built buildings.
      return obj.id ? (buildingLevel(root, obj.id).level > 0 ? 1 : 0) : buildingLevels(root).length;
    case "upgrade":
      // With an ID: that building's level (count = target level); without an ID: total upgrade steps.
      return obj.id ? buildingLevel(root, obj.id).level : buildingLevels(root).reduce((n, b) => n + Math.max(0, b.level - 1), 0);
    case "research": {
      const done = Array.isArray(root.research?.done) ? root.research.done : [];
      if (!obj.id) return done.length;
      const ix = root.idTable.indexOf(obj.id);
      return ix >= 0 && done.includes(ix) ? 1 : 0;
    }
    case "unlock_parcel":
      return root.islands[island]?.parcels.length ?? 0;
    default:
      return 0;
  }
}

function applyEvents(root: SaveRoot, content: ContentLookup, obj: Objective, events: readonly DomainEvent[], have: number, seen: string[]): { n: number; seen: string[] } {
  const rule = OBJECTIVE_EVENT_MAP[obj.type];
  if (!rule) return { n: have, seen };
  let n = have;
  let s = seen;
  for (const ev of events) {
    if (n >= obj.count) break;
    if (!rule.events.includes(ev.type)) continue;
    const data = (ev.data ?? {}) as Data;
    for (const hit of rule.read(data)) {
      if (n >= obj.count) break;
      if (obj.id && hit.key !== obj.id) continue;
      if (!tagMatch(content, obj, hit.key)) continue;
      if (obj.distinct) {
        if (!hit.key || s.includes(hit.key)) continue;
        s = [...s, hit.key];
        n += 1;
        continue;
      }
      if (hit.uid) {
        const k = `u${hit.uid}`;
        if (s.includes(k)) continue;
        s = [...s, k];
      }
      n = Math.min(obj.count, n + hit.n);
    }
  }
  return { n, seen: s };
}

/**
 * Advances an active quest entry with events. If the step ends it moves to the next step (the same events do not
 * count toward the new step; state objectives are measured immediately); when the last step ends, "claimable".
 * A story-linked quest completes only when the NPC step advances (the objectives are for the image/ring).
 */
export function advanceEntry(root: SaveRoot, content: ContentLookup, def: Quest, entry: QuestEntry, events: readonly DomainEvent[], seq: number): QuestEntry {
  if (entry.status === "claimable") return entry;
  const bound = storyBinding(root, content, def);
  let e: QuestEntry = { ...entry, progress: [...entry.progress], ...(entry.seen ? { seen: entry.seen.map((s) => [...s]) } : {}) };
  let evs = events;
  for (let guard = 0; guard < def.steps.length + 1; guard++) {
    const step = def.steps[e.step];
    if (!step) break;
    const progress: number[] = [];
    const seen: string[][] = [];
    step.objectives.forEach((obj, i) => {
      const have = e.progress[i] ?? 0;
      const s0 = e.seen?.[i] ?? [];
      if (obj.where && !evalCondition(root, obj.where, content)) {
        progress.push(obj.mode === "state" ? 0 : have);
        seen.push(s0);
        return;
      }
      if (obj.mode === "state") {
        progress.push(Math.min(obj.count, stateCount(root, content, obj)));
        seen.push([]);
        return;
      }
      const r = applyEvents(root, content, obj, evs, have, s0);
      progress.push(r.n);
      // Once the objective is full the key set is unnecessary (keeps the save small).
      seen.push(r.n >= obj.count ? [] : r.seen);
    });
    const changed = JSON.stringify(progress) !== JSON.stringify(e.progress) || JSON.stringify(seen) !== JSON.stringify(e.seen ?? step.objectives.map(() => []));
    e = { ...e, progress, seen, ...(changed ? { lastSeq: seq } : {}) };
    const complete = bound ? bound.done : step.objectives.every((o, i) => progress[i]! >= o.count);
    if (!complete) break;
    if (bound || e.step + 1 >= def.steps.length) {
      e = { ...e, status: "claimable", lastSeq: seq };
      break;
    }
    const next = def.steps[e.step + 1]!;
    e = { ...e, step: e.step + 1, progress: next.objectives.map(() => 0), seen: next.objectives.map(() => []), lastSeq: seq };
    evs = [];
  }
  return e;
}

/** New active entry: state objectives are measured immediately (directly "claimable" if the condition was already met). */
export function freshEntry(root: SaveRoot, content: ContentLookup, def: Quest, seq: number, daily = false): QuestEntry {
  const first = def.steps[0]!;
  const e: QuestEntry = {
    id: def.id,
    step: 0,
    status: "active",
    progress: first.objectives.map(() => 0),
    seen: first.objectives.map(() => []),
    startedSeq: seq,
    lastSeq: seq,
    ...(daily ? { daily: true as const } : {}),
  };
  return advanceEntry(root, content, def, e, [], seq);
}
