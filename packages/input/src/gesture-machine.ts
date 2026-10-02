/**
 * Jest durum makinesi (docs/19 §3.3). Saf: DOM bilmez, oyun durumuna yazmaz.
 * Girdi = işaretçi olayları + bağlam; çıktı = niyetler (Intent). Eşikler dp ve ms'dir,
 * kare hızından bağımsızdır (kenar durumu #10).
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

/** Kolay Yapı / "küçük eller" eşikleri (docs/19 §3.2). */
export const THRESHOLDS_EASY: Thresholds = { ...THRESHOLDS, tapSlop: 16, dragSlopCam: 16, twistStartRad: (12 * Math.PI) / 180 };

export interface GestureContext {
  /** Kement aracı açık mı (zeminde uzun basış). */
  lassoTool: boolean;
  /** Dokun-al kipi: nesneye dokunuş taşımayı başlatır (Kolay Yapı'da varsayılan). */
  carryMode: boolean;
  /** Uzun basışın nesne üstünde al-taşı anlamı var mı (ada gezintisinde yok). */
  longPressPickup: boolean;
  /** Seçili nesne/hayalet üstünde başlayan iki parmak burma nesneyi döndürür (plan §5.2 kural 3 ile tutarlı: aksi halde kamera). */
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

  /** Dokun-al kipini başlat ("taşı" düğmesi, satır 34). */
  beginCarry(at: Point): Intent[] {
    if (this.state !== "IDLE") return [];
    this.state = "CARRY";
    this.carrying = true;
    return [{ type: "object.pickup", at }];
  }

  /** Taşımayı iptal et (iptal düğmesi, mod değişimi; satır 37). */
  cancelCarry(): Intent[] {
    if (!this.carrying) return [];
    this.carrying = false;
    this.state = this.fingers.length ? this.state : "IDLE";
    return [{ type: "object.drag.cancel" }];
  }

  down(id: number, at: Point, t: number, target: Target): Intent[] {
    if (this.fingers.length >= 2) return []; // üçüncü parmak yok sayılır
    const f: Finger = { id, start: at, pos: at, t0: t, target, moved: 0 };
    this.fingers.push(f);

    if (this.fingers.length === 2) return this.secondDown();

    if (this.carrying) {
      // CARRY: dokunuş bırakır; kamera jestleri normal çalışır (satır 35–36).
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
        // Arayüzde bir parmak varken dünyadaki ikinci parmak kamera sayılır (docs/19 §3.11).
        this.fingers.shift();
        this.state = "PRESS";
        return [];
      default:
        break; // PAINT: vuruş korunur (satır 39)
    }
    const [a, b] = this.fingers as [Finger, Finger];
    const span = Math.max(this.th.pinchMinSpan, dist(a.pos, b.pos));
    const ang = angle(a.pos, b.pos);
    const m = mid(a.pos, b.pos);
    // Nesne burması adayı: parmaklardan biri seçili nesnede/hayalette indi (aktif sürükleme yine iptal edildi).
    const obj = this.ctx.objectTwist === true && (a.target === "selected" || b.target === "selected");
    this.two = { span0: span, ang0: ang, mid0: m, spanPrev: span, angPrev: ang, midPrev: m, yawOpen: false, y0: [a.pos.y, b.pos.y], obj };
    this.state = "TWO_PENDING";
    return out;
  }

  /**
   * Kare başına toplu hareket (docs/19 §3.1: girdi kare başına bir kez, en son konum).
   * İki parmak aynı karede birlikte değerlendirilir; tek tek işlemek eğimi burma sanabilir.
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
          // Hızlı savurma kameradır (satır 16).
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
        // Seçili nesne + burma = nesne döndür; çimdik önce gelirse kamera (aşağıdaki dal).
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
        // Kalan parmak kaydırmaya devam eder; nesne jestine dönülmez (satır 32).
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

  /** Zaman ilerlemesi: uzun basış kararı (satır 8–10). Her karede çağrılır. */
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

  /** pointercancel, arka plana geçiş, yön değişimi, modal (satır 40). */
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
