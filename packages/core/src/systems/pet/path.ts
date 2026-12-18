import type { Objective, Pet, PetPathState, SaveRoot } from "@minik/schema";
import type { DomainEvent } from "../../commands/types";
import { buildingLevel, countPlaced, evalCondition } from "../../conditions";
import type { ContentLookup } from "../../ports";

/**
 * Friendship path reducer (docs/21 §3.2–3.3, docs/47 §3.4). Pure: advances path counters from
 * transaction events. Counters are cumulative and only grow; a `state` objective is checked only when a
 * stage completes (breaking it later does not undo the friendship, docs/21 §5).
 *
 * Since systems do not import each other, the quest system's objective map is duplicated here as a small
 * subset; event names and data shape are identical to the quest map.
 */

type Data = Record<string, unknown>;
interface Hit {
  key: string;
  n: number;
  uid?: number;
}
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const pos = (v: unknown, d = 1): number => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : d);

/** Objective types allowed on a path and their readers (the validator enforces the same set). */
export const PATH_EVENT_MAP: Readonly<Partial<Record<Objective["type"], { events: readonly string[]; read: (d: Data) => Hit[] }>>> = {
  place: { events: ["island.objectPlaced"], read: (d) => (str(d["ref"]).startsWith("bld.") ? [] : [{ key: str(d["ref"]), n: 1, uid: pos(d["uid"], 0) }]) },
  pet_interact: { events: ["pet.interacted"], read: (d) => [{ key: str(d["pet"]), n: 1 }] },
  craft: { events: ["craft.done"], read: (d) => [{ key: str(d["recipe"]), n: pos(d["qty"]) }] },
  gather: { events: ["gather.collected"], read: (d) => [{ key: str(d["res"]), n: pos(d["n"]) }] },
  build: { events: ["building.built"], read: (d) => [{ key: str(d["id"]), n: 1 }] },
  activity_do: { events: ["life.activityDone"], read: (d) => [{ key: str(d["activity"]), n: 1 }] },
};
export const PATH_STATE_TYPES: ReadonlySet<Objective["type"]> = new Set(["place", "build"]);

function tagMatch(content: ContentLookup, obj: Objective, key: string): boolean {
  if (!obj.tag) return true;
  if (obj.type === "activity_do") return key === obj.tag;
  return !!content.get<{ tags?: string[] }>(key)?.tags?.includes(obj.tag);
}

function stateCount(root: SaveRoot, content: ContentLookup, obj: Objective): number {
  if (obj.type === "place") return countPlaced(root, content, { id: obj.id, tag: obj.tag, distinct: obj.distinct, skipBuildings: true });
  if (obj.type === "build") return obj.id && buildingLevel(root, obj.id).level > 0 ? 1 : 0;
  return 0;
}

function applyEvents(content: ContentLookup, obj: Objective, events: readonly DomainEvent[], have: number, seen: string[]): { n: number; seen: string[] } {
  const rule = PATH_EVENT_MAP[obj.type];
  if (!rule) return { n: have, seen };
  let n = have;
  let s = seen;
  for (const ev of events) {
    if (n >= obj.count) break;
    if (!rule.events.includes(ev.type)) continue;
    for (const hit of rule.read((ev.data ?? {}) as Data)) {
      if (n >= obj.count) break;
      if (obj.id && hit.key !== obj.id) continue;
      if (!tagMatch(content, obj, hit.key)) continue;
      const k = obj.distinct ? hit.key : hit.uid ? `u${hit.uid}` : "";
      if (k) {
        // The same object (move/bring back) or, in distinct counting, the same ID counts once.
        if (s.includes(k)) continue;
        s = [...s, k];
      }
      n = Math.min(obj.count, n + (obj.distinct ? 1 : hit.n));
    }
  }
  return { n, seen: s };
}

const same = (a: PetPathState, b: PetPathState) => a.step === b.step && JSON.stringify(a.progress) === JSON.stringify(b.progress) && JSON.stringify(a.seen ?? []) === JSON.stringify(b.seen ?? []);
export const samePath = same;

/**
 * Advances the path with events. When a stage ends it moves to the next stage (the same events do not count
 * toward the new stage; state objectives are measured immediately). When the last stage ends, `step = step count`.
 */
export function advancePath(root: SaveRoot, content: ContentLookup, def: Pet, path: PetPathState, events: readonly DomainEvent[]): PetPathState {
  const steps = def.friendship.steps;
  let e: PetPathState = { step: path.step, progress: [...path.progress], seen: (path.seen ?? []).map((x) => [...x]) };
  let evs = events;
  for (let guard = 0; guard <= steps.length; guard++) {
    const step = steps[e.step];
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
      const r = applyEvents(content, obj, evs, have, s0);
      progress.push(r.n);
      seen.push(r.n >= obj.count ? [] : r.seen);
    });
    e = { step: e.step, progress, seen };
    if (!step.objectives.every((o, i) => progress[i]! >= o.count)) break;
    const nextStep = steps[e.step + 1];
    e = nextStep ? { step: e.step + 1, progress: nextStep.objectives.map(() => 0), seen: nextStep.objectives.map(() => []) } : { step: e.step + 1, progress: [], seen: [] };
    evs = [];
  }
  return e;
}
