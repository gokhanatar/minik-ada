/**
 * Game loop hooks (docs/66 İP-00). Bootstrap calls `frame(dt, nowMs)` every frame:
 * first the frame hooks (`onFrame`), then fixed-step sim ticks for the accumulated time
 * (`onSimTick`, 4 Hz). When the tab returns from the background, at most `MAX_CATCH_UP` ticks are caught up;
 * the missed time is dropped (no waits/timers, K rules).
 */

export const SIM_HZ = 4;
export const SIM_STEP_MS = 1000 / SIM_HZ;
const MAX_CATCH_UP = 4;

/** `dt`: seconds (clamped, at most 0.1); `nowMs`: performance clock. */
export type FrameHook = (dt: number, nowMs: number) => void;
/** `tick`: number of sim ticks since the start of the session. */
export type SimHook = (tick: number) => void;

export class GameLoop {
  private readonly frameHooks = new Set<FrameHook>();
  private readonly simHooks = new Set<SimHook>();
  private acc = 0;
  private tickNo = 0;
  private play = 0;
  private frameMs = 0;

  constructor(private readonly onError: (where: string, e: unknown) => void = () => {}) {}

  onFrame(fn: FrameHook): () => void {
    this.frameHooks.add(fn);
    return () => this.frameHooks.delete(fn);
  }

  onSimTick(fn: SimHook): () => void {
    this.simHooks.add(fn);
    return () => this.simHooks.delete(fn);
  }

  /**
   * Real duration of this frame (ms, at most 250: same clamp as the game clock). The `onFrame` dt is clamped at 0.1 s
   * (so animation does not jump); path-following work such as walking uses this so that on a slow device movement does not
   * run slower than the game clock (at 3 fps walking runs 2.5x faster; there is no jump because the position follows the path).
   */
  get frameElapsedMs(): number {
    return this.frameMs;
  }

  get ticks(): number {
    return this.tickNo;
  }

  /**
   * Game clock (play time, integer ms): the store's `gameClock`. Advances only while frames are flowing;
   * time spent in the background is not counted (at most 250 ms per frame).
   */
  get playMs(): number {
    return Math.floor(this.play);
  }

  /** After loading, continue from the last known game clock in the save. */
  resumePlayAt(ms: number): void {
    this.play = Math.max(this.play, ms);
  }

  /** One frame: `dtSec` is the raw frame duration (seconds). */
  frame(dtSec: number, nowMs: number): void {
    const dt = Math.min(Math.max(dtSec, 0), 0.1);
    this.frameMs = Math.min(Math.max(dtSec, 0), 0.25) * 1000;
    this.play += this.frameMs;
    for (const fn of this.frameHooks) this.run("frame", () => fn(dt, nowMs));
    this.acc = Math.min(this.acc + Math.max(dtSec, 0) * 1000, SIM_STEP_MS * MAX_CATCH_UP);
    while (this.acc >= SIM_STEP_MS) {
      this.acc -= SIM_STEP_MS;
      const t = ++this.tickNo;
      for (const fn of this.simHooks) this.run("sim", () => fn(t));
    }
  }

  // An error in one feature does not stop the loop or the other features.
  private run(where: string, f: () => void): void {
    try {
      f();
    } catch (e) {
      this.onError(where, e);
    }
  }
}
