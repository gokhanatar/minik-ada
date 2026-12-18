import { GestureMachine, type Intent, type Point, type Target } from "./gesture-machine";

/**
 * Pointer Events -> GestureMachine bridge (docs/19 §3.1). Attached only to the canvas;
 * UI elements are DOM, so their events never reach the canvas. Moves are coalesced per
 * frame; the down/up order is preserved.
 */
export interface PointerAdapterOptions {
  /** What is at a screen point: handle, selected object, object, ground, canvas. */
  classify(p: Point): Target;
  /** Edge safety: system gesture strips and palm rejection (docs/19 §3.4). */
  rejectEdgePx?: number;
  rejectBottomPx?: number;
  rejectContactRadiusPx?: number;
  now?: () => number;
}

type Queued = { kind: "down"; id: number; at: Point; target: Target } | { kind: "up"; id: number } | { kind: "cancel" };

export class PointerAdapter {
  private readonly queue: Queued[] = [];
  private readonly latest = new Map<number, Point>();
  private readonly active = new Set<number>();
  private readonly ac = new AbortController();
  private readonly now: () => number;

  constructor(
    private readonly el: HTMLElement,
    readonly machine: GestureMachine,
    private readonly opts: PointerAdapterOptions,
  ) {
    this.now = opts.now ?? (() => performance.now());
    const sig = { signal: this.ac.signal };
    el.addEventListener("pointerdown", (e) => this.onDown(e), sig);
    el.addEventListener("pointermove", (e) => this.onMove(e), sig);
    el.addEventListener("pointerup", (e) => this.onUp(e), sig);
    el.addEventListener("pointercancel", () => this.queue.push({ kind: "cancel" }), sig);
    el.addEventListener("lostpointercapture", (e) => this.active.has(e.pointerId) && this.queue.push({ kind: "up", id: e.pointerId }), sig);
    document.addEventListener("visibilitychange", () => document.hidden && this.queue.push({ kind: "cancel" }), sig);
    el.style.touchAction = "none";
  }

  private local(e: PointerEvent): Point {
    const r = this.el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private onDown(e: PointerEvent): void {
    const p = this.local(e);
    const r = this.el.getBoundingClientRect();
    const edge = this.opts.rejectEdgePx ?? 8;
    const bottom = this.opts.rejectBottomPx ?? 16;
    const radius = Math.max(e.width, e.height) / 2;
    if (p.x < edge || p.x > r.width - edge || p.y > r.height - bottom) return;
    if (e.pointerType === "touch" && radius > (this.opts.rejectContactRadiusPx ?? 30)) return;
    if (this.active.size >= 2) return;
    this.el.setPointerCapture(e.pointerId);
    this.active.add(e.pointerId);
    this.queue.push({ kind: "down", id: e.pointerId, at: p, target: this.opts.classify(p) });
  }

  private onMove(e: PointerEvent): void {
    if (this.active.has(e.pointerId)) this.latest.set(e.pointerId, this.local(e));
  }

  private onUp(e: PointerEvent): void {
    if (!this.active.has(e.pointerId)) return;
    this.latest.set(e.pointerId, this.local(e));
    this.queue.push({ kind: "up", id: e.pointerId });
  }

  /** Called once per frame; returns the ordered list of intents. */
  flush(): Intent[] {
    const t = this.now();
    const out: Intent[] = [];
    const pushMoves = () => {
      if (this.latest.size === 0) return;
      out.push(...this.machine.moveMany([...this.latest.entries()], t));
      this.latest.clear();
    };
    for (const q of this.queue) {
      if (q.kind === "down") {
        pushMoves();
        out.push(...this.machine.down(q.id, q.at, t, q.target));
      } else if (q.kind === "up") {
        pushMoves();
        out.push(...this.machine.up(q.id, t));
        this.active.delete(q.id);
      } else {
        this.latest.clear();
        this.active.clear();
        out.push(...this.machine.cancel());
      }
    }
    this.queue.length = 0;
    pushMoves();
    out.push(...this.machine.tick(t));
    return out;
  }

  dispose(): void {
    this.ac.abort();
  }
}
