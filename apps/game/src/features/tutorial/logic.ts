import { conditions, type ContentLookup } from "@minik/core";
import type { SaveRoot, Tutorial } from "@minik/schema";

/**
 * Tutorial logic (docs/61, docs/66 İP-14): pure and DOM-free; unit tested. Step state lives in
 * `player.flags` (`<step>.done`, `<step>.skip`); conditions use core's condition language
 * (`conditions.evalCondition`). Steps depend on state, not on each other (docs/61 §3.7):
 * if the player does it before the hint, the step silently becomes `done`; out-of-order play skips steps.
 */

/** Minimum play time between two HUD element reveals (`tut.hud.reveal_min_gap_sec`). */
export const REVEAL_GAP_MS = 20_000;
/** Pass threshold for the camera step (`tut.camera.pass_zoom_delta`): a 20% change in distance. */
export const CAMERA_PASS_DELTA = 0.2;

/** A contextual hint is visible at most this many seconds (with the target on screen and the player not busy), then counts as shown once and closes. */
export const CONTEXT_SHOW_SEC = 12;
/** Minimum play time after a contextual hint closes before the next one may appear (to avoid a shower of hints). */
export const CONTEXT_GAP_MS = 60_000;
/** Flag written when the core is done (contextual start condition). */
export const CORE_DONE_FLAG = "tut.core_done";

export type StepState = "done" | "skipped" | "open";

export const stepState = (flags: Readonly<Record<string, boolean>>, id: string): StepState => (flags[`${id}.done`] === true ? "done" : flags[`${id}.skip`] === true ? "skipped" : "open");

/** The last two digits of the ID are the step order (`tut.arrive.bottle_01`). */
export const stepNo = (id: string): number => Number(id.slice(-2));

/** Steps from content, in order. */
export function loadSteps(content: { withPrefix(p: string): string[]; get<T>(id: string): T | undefined }): Tutorial[] {
  return content
    .withPrefix("tut")
    .map((id) => content.get<Tutorial>(id))
    .filter((d): d is Tutorial => !!d)
    .sort((a, b) => stepNo(a.id) - stepNo(b.id));
}

export interface Caps {
  /** Whether the creation editor panel is registered (section D). */
  editor: boolean;
  /** Whether a sample island trip is possible (whether sample island data exists). */
  sampleIsland: boolean;
}

export interface Finish {
  id: string;
  state: "done" | "skipped";
}

export interface Plan {
  finish: Finish[];
  /** The next step currently being hinted; null otherwise (tutorial done or waiting). */
  active: Tutorial | null;
}

/**
 * One evaluation round. `signals`: edge events that arrived before this round (store events, `panel:<id>`,
 * `tut.*` game events); counted only while the step is eligible (`startWhen` true).
 * The result is a single round: the caller processes the `finish` list and reschedules when the store changes.
 *
 * Two layers (docs/61 §0): `core` steps are ordered, and out-of-order play skips the earlier ones;
 * `context` steps are independent of each other, hint only when their own condition is true and
 * never cause another step to be skipped. `contextOk`: whether a contextual hint may appear now (has the gap elapsed).
 */
export function plan(root: SaveRoot, steps: readonly Tutorial[], signals: ReadonlySet<string>, caps: Caps, content: ContentLookup, contextOk = true): Plan {
  const flags = root.player.flags;
  const holds = (c: Tutorial["startWhen"]) => conditions.evalCondition(root, c, content);
  const finish: Finish[] = [];
  const closed = new Set<string>();
  const capsOkOf = (s: Tutorial) => (s.needs ?? []).every((n) => (n === "editor" ? caps.editor : caps.sampleIsland));
  const seq = steps.filter((s) => s.mode !== "reactive" && s.tier === "core");
  const ctx = steps.filter((s) => s.mode !== "reactive" && s.tier === "context");
  let maxDone = -1;

  // Shared completion check for every step (state or event). True if it completes.
  const settle = (s: Tutorial, st: StepState): boolean => {
    const eligible = s.startWhen === undefined || holds(s.startWhen);
    const byState = s.doneWhen !== undefined && holds(s.doneWhen);
    const byEvent = eligible && (s.doneOn ?? []).some((e) => signals.has(e));
    if (byState || byEvent) {
      finish.push({ id: s.id, state: "done" });
      closed.add(s.id);
      return true;
    }
    if (st === "skipped") closed.add(s.id);
    return false;
  };

  seq.forEach((s, i) => {
    const st = stepState(flags, s.id);
    if (st === "done") {
      maxDone = Math.max(maxDone, i);
      return;
    }
    if (!capsOkOf(s)) {
      if (st === "open") finish.push({ id: s.id, state: "skipped" });
      closed.add(s.id);
      return;
    }
    if (settle(s, st)) maxDone = Math.max(maxDone, i);
  });

  // If a later step finished, the earlier ones are skipped ("out-of-order play", docs/61 §3.7).
  seq.forEach((s, i) => {
    if (i < maxDone && !closed.has(s.id) && stepState(flags, s.id) === "open") {
      finish.push({ id: s.id, state: "skipped" });
      closed.add(s.id);
    }
  });

  for (const s of ctx) {
    const st = stepState(flags, s.id);
    if (st === "done") continue;
    if (!capsOkOf(s)) {
      if (st === "open") finish.push({ id: s.id, state: "skipped" });
      closed.add(s.id);
      continue;
    }
    settle(s, st);
  }

  const pick = (list: readonly Tutorial[]) =>
    list.find((s) => {
      if (closed.has(s.id) || stepState(flags, s.id) !== "open") return false;
      return s.startWhen === undefined || holds(s.startWhen);
    }) ?? null;
  const active = pick(seq) ?? (contextOk ? pick(ctx) : null);
  return { finish, active };
}

/** Whether all core steps are finished or skipped (when done, the full basic HUD opens). */
export function coreClosed(root: SaveRoot, steps: readonly Tutorial[]): boolean {
  return steps.every((s) => s.mode === "reactive" || s.tier !== "core" || stepState(root.player.flags, s.id) !== "open");
}

/** Whether all ordered steps (core + contextual) are finished or skipped (the tutorial's absolute end). */
export function allClosed(root: SaveRoot, steps: readonly Tutorial[]): boolean {
  return steps.every((s) => s.mode === "reactive" || stepState(root.player.flags, s.id) !== "open");
}

/** Reward info for a step (granted only when `done`; the core pays once). */
export const rewardOf = (s: Tutorial): { cp?: number; coins?: number } => ({ ...(s.reward?.cp ? { cp: s.reward.cp } : {}), ...(s.reward?.coins ? { coins: s.reward.coins } : {}) });

// ---------------------------------------------------------------- hint ladder

export type Hint = Tutorial["hints"][number];

/**
 * Idle time counter (docs/61 §3.2): reset when the player issues a command; does not advance while the player is busy
 * (placing, in a panel, rotating the camera). In seconds, driven by the frame dt.
 */
export class Ladder {
  idle = 0;

  tick(dtSec: number, busy: boolean): void {
    if (!busy) this.idle += dtSec;
  }

  reset(): void {
    this.idle = 0;
  }

  /** Rungs whose threshold has been passed (`idle` included). */
  reached(hints: readonly Hint[]): Hint[] {
    return hints.filter((h) => h.afterIdleSec <= this.idle);
  }

  /** Rungs that just passed their threshold on the last tick (one-time rungs: character pointing, camera pan). */
  crossed(hints: readonly Hint[], prevIdle: number): Hint[] {
    return hints.filter((h) => h.afterIdleSec > prevIdle && h.afterIdleSec <= this.idle);
  }
}

// ---------------------------------------------------------------- HUD reveal queue

/**
 * HUD elements: at most 1 new element at a time, at least `REVEAL_GAP_MS` of play time between two reveals
 * (docs/61 §3.3). `now` (the step's primary element) is not held by the gap but resets the counter.
 */
/** HUD flags unlocked by all steps (skip = finish: the same flags are set; stable order). */
export function allRevealKeys(steps: readonly Tutorial[]): string[] {
  const out = new Set<string>();
  for (const s of steps) for (const k of [...s.reveals, ...s.revealNow]) out.add(k);
  return [...out];
}

export class RevealQueue {
  private pending: string[] = [];
  private lastAt: number | null = null;

  /** Adds keys that are neither open nor queued to the queue. */
  enqueue(keys: readonly string[], isOpen: (k: string) => boolean): void {
    for (const k of keys) if (!isOpen(k) && !this.pending.includes(k)) this.pending.push(k);
  }

  get size(): number {
    return this.pending.length;
  }

  /** If the gap has elapsed, pops the next one. */
  next(playMs: number, isOpen: (k: string) => boolean): string | null {
    while (this.pending.length && isOpen(this.pending[0]!)) this.pending.shift();
    if (!this.pending.length) return null;
    if (this.lastAt !== null && playMs - this.lastAt < REVEAL_GAP_MS) return null;
    this.lastAt = playMs;
    return this.pending.shift() ?? null;
  }

  /** Primary element: appears immediately. */
  now(key: string, playMs: number): string {
    this.pending = this.pending.filter((k) => k !== key);
    this.lastAt = playMs;
    return key;
  }
}

// ---------------------------------------------------------------- target resolution

export interface HintTarget {
  kind: "prop" | "ui" | "object" | "tag";
  key: string;
}

/** `prop` | `ui:<anahtar>` | `object:<ref>` | `tag:<etiket>`. */
export function parseTarget(t: string | undefined): HintTarget | null {
  if (!t) return null;
  if (t === "prop") return { kind: "prop", key: "" };
  const i = t.indexOf(":");
  if (i < 0) return null;
  const kind = t.slice(0, i);
  const key = t.slice(i + 1);
  return (kind === "ui" || kind === "object" || kind === "tag") && key ? { kind, key } : null;
}

/** `data-tut` candidates for a UI target (the button itself or a feature slot). */
export function uiSelectors(key: string): string[] {
  const bare = key.replace(/^hud\./, "");
  return [`[data-tut="${key}"]`, `[data-tut="slot.tut.${bare}"]`, `[data-tut="slot.${bare}"]`];
}

// ---------------------------------------------------------------- world objects

export interface WantedProp {
  key: string;
  kind: NonNullable<Tutorial["spawn"]>["kind"];
  at: string;
  asset?: string | undefined;
}

export const specKey = (kind: string, at: string, asset?: string): string => `${kind}:${at}:${asset ?? ""}`;

/**
 * Tutorial objects that should be in the world right now: when the step is open and eligible; they also stay if skipped but
 * the reward is still unpaid ("a skipped goal does not vanish", docs/61 §3.7). A finished step's object is removed.
 */
export function wantedProps(root: SaveRoot, steps: readonly Tutorial[], caps: Caps, content: ContentLookup): WantedProp[] {
  const flags = root.player.flags;
  const out = new Map<string, WantedProp>();
  for (const s of steps) {
    if (!s.spawn || s.mode === "reactive") continue;
    if ((s.needs ?? []).some((n) => (n === "editor" ? !caps.editor : !caps.sampleIsland))) continue;
    const st = stepState(flags, s.id);
    if (st === "done") continue;
    const unpaid = !!s.reward && flags[`${s.id}.paid`] !== true;
    const eligible = s.startWhen === undefined || conditions.evalCondition(root, s.startWhen, content);
    if (st === "open" ? !eligible : !unpaid) continue;
    const key = specKey(s.spawn.kind, s.spawn.at, s.spawn.asset);
    out.set(key, { key, kind: s.spawn.kind, at: s.spawn.at, asset: s.spawn.asset });
  }
  return [...out.values()];
}
