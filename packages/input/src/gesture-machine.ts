/**
 * Gesture state machine (docs/19 §3.3). Pure: knows nothing of the DOM, never writes game state.
 * Input = pointer events + context; output = intents (Intent). Thresholds are in dp and ms,
 * independent of frame rate (edge case #10).
 */

export type Target = "ui" | "handle" | "selected" | "object" | "ground" | "canvas";

export type GestureState =
  | "IDLE"
  | "UI_CAPTURED"
  | "PRESS"
  | "CAM_PAN"
  | "OBJ_ARMED"
  | "OBJ_DRAG"
  | "HANDLE_DRAG"
  | "LASSO"
  | "TWO_PENDING"
  | "TWO_FREE"
  | "TWO_TILT"
  | "TWO_OBJ"
  | "CARRY"
  | "PAINT";

export interface Point {
  x: number;
  y: number;
}

export type Intent =
  | { type: "tap"; at: Point; target: Target; double: boolean }
  | { type: "cam.pan.begin" | "cam.pan.end" | "cam.two.begin" | "cam.two.end" | "cam.tilt.begin" }
  | { type: "cam.pan"; dx: number; dy: number }
  | { type: "cam.zoom"; scale: number; at: Point }
  | { type: "cam.yaw"; radians: number }
  | { type: "cam.tilt"; dy: number }
  | { type: "object.pickup"; at: Point }
  | { type: "object.drag.begin"; at: Point }
  | { type: "object.drag"; at: Point }
  | { type: "object.drop"; at: Point }
  | { type: "object.drag.cancel" }
  | { type: "object.rotate.begin" | "object.rotate.end" | "object.rotate.cancel" }
  | { type: "object.rotate"; radians: number }
  | { type: "handle.begin" | "handle.drag" | "handle.end"; at: Point }
  | { type: "handle.cancel" }
  | { type: "lasso.begin" | "lasso.extend" | "lasso.end"; at: Point }
  | { type: "lasso.cancel" }
  | { type: "paint.begin" | "paint.stroke" | "paint.end"; at: Point }
  | { type: "haptic"; pattern: "pickup" | "cancel" };

export interface Thresholds {
  tapSlop: number;
  dragSlopCam: number;
  dragSlopObj: number;
  dragObjMs: number;
  longPressMs: number;
  doubleTapMs: number;
  doubleTapDist: number;
  pinchStart: number;
  twistStartRad: number;
  tiltStart: number;
  pinchMinSpan: number;
  minContactMs: number;
}

export const THRESHOLDS: Thresholds = {
  tapSlop: 10,
  dragSlopCam: 10,
  dragSlopObj: 8,
  dragObjMs: 120,
  longPressMs: 350,
  doubleTapMs: 300,
  doubleTapDist: 24,
  pinchStart: 12,
  twistStartRad: (8 * Math.PI) / 180,
  tiltStart: 12,
  pinchMinSpan: 8,
  minContactMs: 30,
};

/** Easy Build / "small hands" thresholds (docs/19 §3.2). */
export const THRESHOLDS_EASY: Thresholds = { ...THRESHOLDS, tapSlop: 16, dragSlopCam: 16, twistStartRad: (12 * Math.PI) / 180 };

export interface GestureContext {
  /** Whether the lasso tool is on (long press on the ground). */
  lassoTool: boolean;
  /** Tap-to-pick mode: tapping an object starts carrying it (default in Easy Build). */
  carryMode: boolean;
  /** Whether a long press on an object means pick-up-and-carry (not while touring the island). */
  longPressPickup: boolean;
  /** A two-finger twist that starts on the selected object/ghost rotates the object (consistent with plan §5.2 rule 3: otherwise camera). */
  objectTwist?: boolean;
}

interface Finger {
  id: number;
  start: Point;
  pos: Point;
  t0: number;
  target: Target;
  moved: number;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);

export class GestureMachine {
  state: GestureState = "IDLE";
  private fingers: Finger[] = [];
  private lastTap: { at: Point; t: number } | null = null;
  private two: { span0: number; ang0: number; mid0: Point; spanPrev: number; angPrev: number; midPrev: Point; yawOpen: boolean; y0: [number, number]; obj: boolean } | null = null;
  private carrying = false;

  constructor(
    private ctx: GestureContext,
    private th: Thresholds = THRESHOLDS,
  ) {}

  setContext(ctx: GestureContext, th?: Thresholds): void {
    this.ctx = ctx;
    if (th) this.th = th;
  }

  /** Start tap-to-pick mode ("move" button, row 34). */
  beginCarry(at: Point): Intent[] {
    if (this.state !== "IDLE") return [];
    this.state = "CARRY";
    this.carrying = true;
    return [{ type: "object.pickup", at }];
  }

  /** Cancel carrying (cancel button, mode change; row 37). */
  cancelCarry(): Intent[] {
    if (!this.carrying) return [];
    this.carrying = false;
    this.state = this.fingers.length ? this.state : "IDLE";
    return [{ type: "object.drag.cancel" }];
  }

  down(id: number, at: Point, t: number, target: Target): Intent[] {
    if (this.fingers.length >= 2) return []; // a third finger is ignored
    const f: Finger = { id, start: at, pos: at, t0: t, target, moved: 0 };
    this.fingers.push(f);

    if (this.fingers.length === 2) return this.secondDown();

    if (this.carrying) {
      // CARRY: a tap drops; camera gestures work normally (rows 35–36).
      this.state = "PRESS";
      return [];
    }
    switch (target) {
      case "ui":
        this.state = "UI_CAPTURED";
        return [];
      case "handle":
        this.state = "HANDLE_DRAG";
        return [{ type: "handle.begin", at }];
      case "selected":
        this.state = "OBJ_ARMED";
        return [];
      case "canvas":
        this.state = "PAINT";
        return [{ type: "paint.begin", at }];
      default:
        this.state = "PRESS";
        return [];
    }
  }

  private secondDown(): Intent[] {
    const out: Intent[] = [];
    switch (this.state) {
      case "CAM_PAN":
        out.push({ type: "cam.pan.end" });
        break;
      case "OBJ_DRAG":
        out.push({ type: "object.drag.cancel" }, { type: "haptic", pattern: "cancel" });
        break;
      case "HANDLE_DRAG":
        out.push({ type: "handle.cancel" });
        break;
      case "LASSO":
        out.push({ type: "lasso.cancel" });
        break;
      case "UI_CAPTURED":
        // While one finger is on the UI, a second finger in the world counts as camera (docs/19 §3.11).
        this.fingers.shift();
        this.state = "PRESS";
        return [];
      default:
        break; // PAINT: the stroke is kept (row 39)
    }
    const [a, b] = this.fingers as [Finger, Finger];
    const span = Math.max(this.th.pinchMinSpan, dist(a.pos, b.pos));
    const ang = angle(a.pos, b.pos);
    const m = mid(a.pos, b.pos);
    // Object twist candidate: one of the fingers landed on the selected object/ghost (the active drag is still cancelled).
    const obj = this.ctx.objectTwist === true && (a.target === "selected" || b.target === "selected");
    this.two = { span0: span, ang0: ang, mid0: m, spanPrev: span, angPrev: ang, midPrev: m, yawOpen: false, y0: [a.pos.y, b.pos.y], obj };
    this.state = "TWO_PENDING";
    return out;
  }

  /**
   * Batched move per frame (docs/19 §3.1: input once per frame, latest position).
   * Both fingers are evaluated together in the same frame; handling them one by one could mistake a tilt for a twist.
   */
  moveMany(updates: ReadonlyArray<readonly [number, Point]>, t: number): Intent[] {
    if (this.fingers.length === 2 && updates.length > 1) {
      for (const [id, at] of updates) {
        const f = this.fingers.find((x) => x.id === id);
        if (f) {
          f.pos = at;
          f.moved = Math.max(f.moved, dist(f.start, at));
        }
      }
      return this.twoMove();
    }
    return updates.flatMap(([id, at]) => this.move(id, at, t));
  }

  move(id: number, at: Point, t: number): Intent[] {
    const f = this.fingers.find((x) => x.id === id);
    if (!f) return [];
    const prev = f.pos;
    f.pos = at;
    f.moved = Math.max(f.moved, dist(f.start, at));

    if (this.fingers.length === 2) return this.twoMove();

    switch (this.state) {
      case "PRESS":
        if (f.moved >= this.th.dragSlopCam) {
          this.state = "CAM_PAN";
          return [{ type: "cam.pan.begin" }, { type: "cam.pan", dx: at.x - f.start.x, dy: at.y - f.start.y }];
        }
        return [];
      case "CAM_PAN":
        return [{ type: "cam.pan", dx: at.x - prev.x, dy: at.y - prev.y }];
      case "OBJ_ARMED":
        if (f.moved >= this.th.dragSlopObj) {
          if (t - f.t0 >= this.th.dragObjMs) {
            this.state = "OBJ_DRAG";
            return [{ type: "object.drag.begin", at }, { type: "haptic", pattern: "pickup" }];
          }
          // A fast fling is camera (row 16).
          this.state = "CAM_PAN";
          return [{ type: "cam.pan.begin" }, { type: "cam.pan", dx: at.x - f.start.x, dy: at.y - f.start.y }];
        }
        return [];
      case "OBJ_DRAG":
        return [{ type: "object.drag", at }];
      case "HANDLE_DRAG":
        return [{ type: "handle.drag", at }];
      case "LASSO":
        return [{ type: "lasso.extend", at }];
      case "PAINT":
        return [{ type: "paint.stroke", at }];
      default:
        return [];
    }
  }

  private twoMove(): Intent[] {
    const [a, b] = this.fingers as [Finger, Finger];
    const two = this.two!;
    const span = Math.max(this.th.pinchMinSpan, dist(a.pos, b.pos));
    const ang = angle(a.pos, b.pos);
    const m = mid(a.pos, b.pos);
    const out: Intent[] = [];

    if (this.state === "TWO_PENDING") {
      const dSpan = Math.abs(span - two.span0);
      const dAng = Math.abs(normAngle(ang - two.ang0));
      const dMid = dist(m, two.mid0);
      const dyA = a.pos.y - two.y0[0];
      const dyB = b.pos.y - two.y0[1];
      const sameDir = Math.sign(dyA) === Math.sign(dyB) && Math.abs(dyA) >= this.th.tiltStart && Math.abs(dyB) >= this.th.tiltStart;
      if (two.obj && dAng >= this.th.twistStartRad && dSpan < this.th.pinchStart) {
        // Selected object + twist = rotate the object; if a pinch comes first, it is camera (branch below).
        this.state = "TWO_OBJ";
        out.push({ type: "object.rotate.begin" }, { type: "object.rotate", radians: normAngle(ang - two.ang0) });
      } else if (sameDir && dSpan < 6 && dAng < this.th.twistStartRad) {
        this.state = "TWO_TILT";
        out.push({ type: "cam.tilt.begin" });
      } else if (dSpan >= this.th.pinchStart || dAng >= this.th.twistStartRad || dMid >= 10) {
        this.state = "TWO_FREE";
        two.yawOpen = dAng >= this.th.twistStartRad;
        out.push({ type: "cam.two.begin" });
      } else {
        return [];
      }
      two.spanPrev = span;
      two.angPrev = ang;
      two.midPrev = m;
      return out;
    }

    if (this.state === "TWO_FREE") {
      if (span !== two.spanPrev) out.push({ type: "cam.zoom", scale: span / two.spanPrev, at: m });
      if (!two.yawOpen && Math.abs(normAngle(ang - two.ang0)) >= this.th.twistStartRad) two.yawOpen = true;
      if (two.yawOpen) {
        const dA = normAngle(ang - two.angPrev);
        if (dA !== 0) out.push({ type: "cam.yaw", radians: dA });
      }
      const dx = m.x - two.midPrev.x;
      const dy = m.y - two.midPrev.y;
      if (dx !== 0 || dy !== 0) out.push({ type: "cam.pan", dx, dy });
    } else if (this.state === "TWO_TILT") {
      const dy = m.y - two.midPrev.y;
      if (dy !== 0) out.push({ type: "cam.tilt", dy });
    } else if (this.state === "TWO_OBJ") {
      const dA = normAngle(ang - two.angPrev);
      if (dA !== 0) out.push({ type: "object.rotate", radians: dA });
    }
    two.spanPrev = span;
    two.angPrev = ang;
    two.midPrev = m;
    return out;
  }

  up(id: number, t: number): Intent[] {
    const idx = this.fingers.findIndex((x) => x.id === id);
    if (idx < 0) return [];
    const f = this.fingers[idx]!;
    this.fingers.splice(idx, 1);

    if (this.state === "TWO_PENDING" || this.state === "TWO_FREE" || this.state === "TWO_TILT" || this.state === "TWO_OBJ") {
      const end: Intent = this.state === "TWO_OBJ" ? { type: "object.rotate.end" } : { type: "cam.two.end" };
      if (this.fingers.length === 1) {
        // The remaining finger keeps panning; it does not return to the object gesture (row 32).
        const rest = this.fingers[0]!;
        rest.start = rest.pos;
        rest.moved = this.th.dragSlopCam;
        const wasTwo = this.state !== "TWO_PENDING";
        this.state = "CAM_PAN";
        return wasTwo ? [end, { type: "cam.pan.begin" }] : [{ type: "cam.pan.begin" }];
      }
      this.state = this.carrying ? "CARRY" : "IDLE";
      return [end];
    }

    const tooShort = t - f.t0 < this.th.minContactMs;
    const out: Intent[] = [];
    switch (this.state) {
      case "UI_CAPTURED":
        break;
      case "PRESS":
        if (this.carrying && !tooShort && f.moved < this.th.tapSlop) {
          this.carrying = false;
          out.push({ type: "object.drop", at: f.pos });
        } else if (!tooShort && f.moved < this.th.tapSlop) {
          out.push(this.tap(f, t));
        }
        break;
      case "OBJ_ARMED":
        if (!tooShort && f.moved < this.th.tapSlop) out.push(this.tap(f, t));
        break;
      case "CAM_PAN":
        out.push({ type: "cam.pan.end" });
        break;
      case "OBJ_DRAG":
        out.push({ type: "object.drop", at: f.pos });
        break;
      case "HANDLE_DRAG":
        out.push({ type: "handle.end", at: f.pos });
        break;
      case "LASSO":
        out.push({ type: "lasso.end", at: f.pos });
        break;
      case "PAINT":
        out.push({ type: "paint.end", at: f.pos });
        break;
      default:
        break;
    }
    this.state = this.carrying ? "CARRY" : "IDLE";
    return out;
  }

  private tap(f: Finger, t: number): Intent {
    const double = !!this.lastTap && t - this.lastTap.t < this.th.doubleTapMs && dist(this.lastTap.at, f.pos) < this.th.doubleTapDist;
    this.lastTap = double ? null : { at: f.pos, t };
    return { type: "tap", at: f.pos, target: f.target, double };
  }

  /** Time advance: long press decision (rows 8–10). Called every frame. */
  tick(t: number): Intent[] {
    if (this.state !== "PRESS" || this.fingers.length !== 1 || this.carrying) return [];
    const f = this.fingers[0]!;
    if (t - f.t0 < this.th.longPressMs || f.moved >= this.th.tapSlop) return [];
    if (f.target === "object" && this.ctx.longPressPickup) {
      this.state = "OBJ_DRAG";
      return [{ type: "object.pickup", at: f.pos }, { type: "haptic", pattern: "pickup" }];
    }
    if (f.target === "ground" && this.ctx.lassoTool) {
      this.state = "LASSO";
      return [{ type: "lasso.begin", at: f.pos }, { type: "haptic", pattern: "pickup" }];
    }
    return [];
  }

  /** pointercancel, going to background, orientation change, modal (row 40). */
  cancel(): Intent[] {
    const out: Intent[] = [];
    switch (this.state) {
      case "OBJ_DRAG":
        out.push({ type: "object.drag.cancel" });
        break;
      case "HANDLE_DRAG":
        out.push({ type: "handle.cancel" });
        break;
      case "LASSO":
        out.push({ type: "lasso.cancel" });
        break;
      case "CAM_PAN":
        out.push({ type: "cam.pan.end" });
        break;
      case "TWO_FREE":
      case "TWO_TILT":
        out.push({ type: "cam.two.end" });
        break;
      case "TWO_OBJ":
        out.push({ type: "object.rotate.cancel" });
        break;
      case "PAINT":
        out.push({ type: "paint.end", at: this.fingers[0]?.pos ?? { x: 0, y: 0 } });
        break;
      default:
        break;
    }
    if (this.carrying) {
      this.carrying = false;
      out.push({ type: "object.drag.cancel" });
    }
    this.fingers = [];
    this.two = null;
    this.state = "IDLE";
    return out;
  }
}

function normAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}
