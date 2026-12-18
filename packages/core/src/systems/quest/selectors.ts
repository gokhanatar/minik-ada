import type { Quest, QuestEntry, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { questDef, questsOf } from "./model";

/**
 * Quest selectors (docs/27 §3.3–3.4). Pure: the same state gives the same bubble; the bubble does not
 * rotate by itself, it is recomputed only when the state changes.
 */

export interface QuestView {
  id: string;
  kind: Quest["kind"];
  status: QuestEntry["status"];
  step: number;
  steps: number;
  /** Total progress of the current step (ring): n / of. */
  n: number;
  of: number;
  /** [progress, target] per objective (illustrated rows on the quest card). */
  rows: [number, number][];
  pinned: boolean;
  hidden: boolean;
  picture: Quest["picture"];
  priority: number;
}

export type HudQuest = QuestView & { reason: "pinned" | "claimable" | "tutorial" | "season" | "story" | "progress" | "creative" | "daily" };

export function questView(root: SaveRoot, content: ContentLookup, e: QuestEntry): QuestView | undefined {
  const def = questDef(content, e.id);
  if (!def) return undefined;
  const q = questsOf(root);
  const step = def.steps[Math.min(e.step, def.steps.length - 1)]!;
  const rows: [number, number][] = step.objectives.map((o, i) => [e.status === "claimable" ? o.count : Math.min(o.count, e.progress[i] ?? 0), o.count]);
  return {
    id: e.id,
    kind: def.kind,
    status: e.status,
    step: e.step,
    steps: def.steps.length,
    n: rows.reduce((s, r) => s + r[0], 0),
    of: rows.reduce((s, r) => s + r[1], 0),
    rows,
    pinned: q.pinned === e.id,
    hidden: q.hidden.includes(e.id),
    picture: def.picture,
    priority: def.priority,
  };
}

const byId = (a: QuestView, b: QuestView) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const byPriority = (a: QuestView, b: QuestView) => b.priority - a.priority || byId(a, b);
/** Progress ratio from highest to lowest (integer cross-multiplication; no floating point). */
const byRatio = (a: QuestView, b: QuestView) => b.n * a.of - a.n * b.of || byPriority(a, b);

const PROGRESS_KINDS: ReadonlySet<Quest["kind"]> = new Set(["building", "collection", "explore", "craft", "social"]);

/**
 * The single quest bubble on the HUD (docs/27 §3.3). Priority: pinned; awaiting reward (oldest);
 * tutorial; season; story (most recently advanced); the most advanced building/collection/discovery/crafting;
 * creative suggestion; daily. A hidden quest (unless pinned) never shows in the bubble. null if there are none.
 */
export function selectHudQuest(root: SaveRoot, content: ContentLookup): HudQuest | null {
  const q = questsOf(root);
  const entries = new Map(q.active.map((e) => [e.id, e]));
  const views = q.active.map((e) => questView(root, content, e)).filter((v): v is QuestView => !!v);
  const pinned = views.find((v) => v.pinned);
  if (pinned) return { ...pinned, reason: "pinned" };
  const shown = views.filter((v) => !v.hidden);
  const seqOf = (v: QuestView) => entries.get(v.id)!.lastSeq;
  const startOf = (v: QuestView) => entries.get(v.id)!.startedSeq;

  const claimable = shown.filter((v) => v.status === "claimable").sort((a, b) => seqOf(a) - seqOf(b) || byId(a, b));
  if (claimable[0]) return { ...claimable[0], reason: "claimable" };
  const active = shown.filter((v) => v.status === "active");
  const tutorial = active.filter((v) => v.kind === "tutorial").sort((a, b) => b.priority - a.priority || startOf(a) - startOf(b) || byId(a, b));
  if (tutorial[0]) return { ...tutorial[0], reason: "tutorial" };
  const season = active.filter((v) => v.kind === "season").sort(byPriority);
  if (season[0]) return { ...season[0], reason: "season" };
  const story = active.filter((v) => v.kind === "story").sort((a, b) => seqOf(b) - seqOf(a) || byId(a, b));
  if (story[0]) return { ...story[0], reason: "story" };
  const progress = active.filter((v) => PROGRESS_KINDS.has(v.kind)).sort(byRatio);
  if (progress[0]) return { ...progress[0], reason: "progress" };
  const creative = active.filter((v) => v.kind === "creative").sort(byPriority);
  if (creative[0]) return { ...creative[0], reason: "creative" };
  const daily = active.filter((v) => v.kind === "daily").sort(byRatio);
  if (daily[0]) return { ...daily[0], reason: "daily" };
  return null;
}
