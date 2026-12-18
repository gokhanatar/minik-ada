import type { Pt } from "./nav";

/**
 * Character state machine (docs/12 §3.4): Idle, MoveTo, gather (walk -> 3 hits), activity
 * (walk -> sit/play -> reward), autonomous (Wander / AutoActivity). Pure: time advances by frame duration
 * (ms), no timers; view and commands are the caller's job (`BrainEvent`).
 * Player input always wins: a new target interrupts the old one.
 */

/** Walking 24 U/s = 1.5 m/s; on paths longer than 8 cells, running at 3 m/s (docs/12 §3.4 rule 8). */
export const WALK_MPS = 1.5;
export const RUN_MPS = 3;
export const RUN_OVER_M = 8;
/** Autonomous idle (docs/12 §3.4 rule 2): only manages the animation flow. */
export const AUTONOMY_MS = 6000;
/** Gather: 3 hits (docs/23 §3.4: 0.6-0.9 s; 0.2 s with reduced motion). */
export const GATHER_MS = 900;
export const GATHER_MS_REDUCED = 200;
/** Activity loop (docs/12 §3.4: 2-6 s). */
export const ACTIVITY_MS = 3000;
export const AUTO_ACTIVITY_MS = 5000;

export interface Seat {
  uid: number;
  point: string;
  x: number;
  y: number;
  z: number;
  fx: number;
  fz: number;
  seated: boolean;
}

export type Goal =
  | { kind: "walk" }
  | { kind: "wander" }
  | { kind: "gather"; uid: number; face: Pt; can: boolean }
  | { kind: "activity"; seat: Seat; auto: boolean };

export type Phase = "idle" | "walk" | "gather" | "activity";

export type BrainEvent =
  | { type: "gatherStart"; uid: number; can: boolean }
  | { type: "gatherDone"; uid: number; can: boolean }
  | { type: "activityStart"; seat: Seat; auto: boolean }
  /** `rewarded`: a rewarded (player-started) activity finished -> `life.doActivity`. */
  | { type: "activityEnd"; seat: Seat; auto: boolean; rewarded: boolean }
  | { type: "autonomy" };

export class AvatarBrain {
  x: number;
  z: number;
  /** Facing direction (unit). */
  fx = 0;
  fz = 1;
  phase: Phase = "idle";
  goal: Goal | null = null;
  running = false;
  reducedMotion = false;
  autonomy = true;
  private path: Pt[] = [];
  private busyMs = 0;
  private idleMs = 0;
  /** Where to return after standing up from an activity (the sitting point may be on a blocked cell). */
  private standAt: Pt | null = null;

  constructor(at: Pt) {
    this.x = at.x;
    this.z = at.z;
  }

  get speed(): number {
    return this.running ? RUN_MPS : WALK_MPS;
  }

  /** New target from the player or autonomy: the running activity is interrupted (if rewarded, the reward is still granted). */
  go(points: Pt[], goal: Goal, length: number): BrainEvent[] {
    const out = this.interrupt();
    this.path = points.slice();
    this.goal = goal;
    this.running = length > RUN_OVER_M;
    this.phase = this.path.length ? "walk" : "idle";
    this.idleMs = 0;
    if (!this.path.length) out.push(...this.arrive());
    return out;
  }

  /** Stop in place (no path); interrupts the running action. */
  stop(): BrainEvent[] {
    const out = this.interrupt();
    this.path = [];
    this.goal = null;
    this.phase = "idle";
    this.idleMs = 0;
    return out;
  }

  /** The target object was removed: the action is interrupted with no reward and no penalty (docs/12 §5). */
  abort(): void {
    if (this.phase === "activity") this.unseat();
    this.path = [];
    this.goal = null;
    this.phase = "idle";
    this.busyMs = 0;
    this.idleMs = 0;
  }

  /** Teleport (stuck recovery, docs/12 §5). */
  place(at: Pt): void {
    this.x = at.x;
    this.z = at.z;
    this.path = [];
    this.standAt = null;
  }

  /** Turns toward the target (tutorial marker); does not change while walking or during an activity. */
  face(dx: number, dz: number): void {
    if (this.phase === "idle") this.look(dx, dz);
  }

  /** Resets the time elapsed without a player command (tap). */
  poke(): void {
    this.idleMs = 0;
  }

  get remaining(): readonly Pt[] {
    return this.path;
  }

  private interrupt(): BrainEvent[] {
    const out: BrainEvent[] = [];
    if (this.phase === "activity" && this.goal?.kind === "activity") {
      const g = this.goal;
      // A tap skips the loop; the reward is still granted (docs/12 §3.4 Activity).
      out.push({ type: "activityEnd", seat: g.seat, auto: g.auto, rewarded: !g.auto });
      this.unseat();
    } else if (this.phase === "gather" && this.goal?.kind === "gather") {
      // Once a hit has started, the gather completes (action feedback is not a wait).
      out.push({ type: "gatherDone", uid: this.goal.uid, can: this.goal.can });
    }
    this.busyMs = 0;
    return out;
  }

  private unseat(): void {
    if (this.standAt) {
      this.x = this.standAt.x;
      this.z = this.standAt.z;
      this.standAt = null;
    }
  }

  private arrive(): BrainEvent[] {
    const g = this.goal;
    this.running = false;
    if (!g || g.kind === "walk" || g.kind === "wander") {
      this.phase = "idle";
      this.goal = null;
      return [];
    }
    if (g.kind === "gather") {
      this.look(g.face.x - this.x, g.face.z - this.z);
      if (!g.can) {
        // No charge or storage full: gathering does not start, the character only looks at the node.
        this.phase = "idle";
        this.goal = null;
        return [];
      }
      this.phase = "gather";
      this.busyMs = this.reducedMotion ? GATHER_MS_REDUCED : GATHER_MS;
      return [{ type: "gatherStart", uid: g.uid, can: g.can }];
    }
    const s = g.seat;
    this.standAt = { x: this.x, z: this.z };
    this.x = s.x;
    this.z = s.z;
    this.look(s.fx, s.fz);
    this.phase = "activity";
    this.busyMs = g.auto ? AUTO_ACTIVITY_MS : this.reducedMotion ? ACTIVITY_MS / 2 : ACTIVITY_MS;
    return [{ type: "activityStart", seat: s, auto: g.auto }];
  }

  private look(dx: number, dz: number): void {
    const l = Math.hypot(dx, dz);
    if (l < 1e-6) return;
    this.fx = dx / l;
    this.fz = dz / l;
  }

  /** One frame. */
  update(dtMs: number): BrainEvent[] {
    const out: BrainEvent[] = [];
    if (this.phase === "walk") {
      let step = (this.speed * dtMs) / 1000;
      while (step > 0 && this.path.length) {
        const t = this.path[0]!;
        const dx = t.x - this.x;
        const dz = t.z - this.z;
        const d = Math.hypot(dx, dz);
        if (d > 1e-6) this.look(dx, dz);
        if (d <= step) {
          this.x = t.x;
          this.z = t.z;
          step -= d;
          this.path.shift();
        } else {
          this.x += (dx / d) * step;
          this.z += (dz / d) * step;
          step = 0;
        }
      }
      if (!this.path.length) out.push(...this.arrive());
      return out;
    }
    if (this.phase === "gather" || this.phase === "activity") {
      this.busyMs -= dtMs;
      if (this.busyMs > 0) return out;
      const g = this.goal;
      this.phase = "idle";
      this.goal = null;
      this.idleMs = 0;
      if (g?.kind === "gather") out.push({ type: "gatherDone", uid: g.uid, can: g.can });
      else if (g?.kind === "activity") {
        out.push({ type: "activityEnd", seat: g.seat, auto: g.auto, rewarded: !g.auto });
        this.unseat();
      }
      return out;
    }
    if (!this.autonomy) return out;
    this.idleMs += dtMs;
    if (this.idleMs >= AUTONOMY_MS) {
      this.idleMs = 0;
      out.push({ type: "autonomy" });
    }
    return out;
  }
}

/**
 * Autonomous choice (docs/12 §3.4 rule 3): weighted random among free points within 12 cells,
 * weight = score x 1 / (1 + distance). `r` is a random number in [0, 1). -1 if there is no candidate.
 */
export function pickWeighted(dists: readonly number[], r: number, scores?: readonly number[]): number {
  let sum = 0;
  const w = dists.map((d, i) => {
    const v = (scores?.[i] ?? 1) / (1 + d);
    sum += v;
    return v;
  });
  if (sum <= 0) return -1;
  let acc = 0;
  const target = r * sum;
  for (let i = 0; i < w.length; i++) {
    acc += w[i]!;
    if (target < acc) return i;
  }
  return w.length - 1;
}

export const AUTO_RADIUS = 12;
export const WANDER_MIN = 4;
export const WANDER_MAX = 10;
