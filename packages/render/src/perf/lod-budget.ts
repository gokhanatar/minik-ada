import { chooseLod, type LodOptions } from "../objects/lod";

/**
 * Triangle and draw call budget controller (docs/00 §7.6-7.7). LOD thresholds (near/far distance) are
 * narrowed by a single scale: as the scale shrinks, fewer chunks are drawn in detail and the rest fall
 * to the far layer (merged, simplified). Pure; takes the view's estimates and returns a scale.
 */

export interface Budget {
  /** Visible triangle cap of the adjustable part (near/mid chunks + near terrain). */
  tris: number;
  /** Adjustable draw call cap (near/mid chunks + near terrain parcels). */
  draws: number;
  /** Total triangle budget of the far layer (object pieces); divided by the chunk count. */
  farTris: number;
}

/** docs/00 §7.6 tiers; values with the far layer (<=36), water, sky and character share subtracted. */
export const BUDGET_MIN: Budget = { tris: 90_000, draws: 56, farTris: 60_000 };
export const BUDGET_MID: Budget = { tris: 200_000, draws: 110, farTris: 110_000 };
export const BUDGET_TOP: Budget = { tris: 360_000, draws: 170, farTris: 200_000 };

/** Triangle cap for a chunk's far piece: the total budget divided by the chunk count (clamped low/high). */
export function farTrisPerChunk(farTris: number, chunks: number): number {
  return Math.max(60, Math.min(4000, Math.floor(farTris / Math.max(1, chunks))));
}

export interface LodCandidate {
  /** Distance to the camera (m). */
  d: number;
  /** Whether it is in view (those outside count toward no budget). */
  visible: boolean;
  /** Estimated triangles: LOD0, LOD1, far layer. */
  tris: readonly [number, number, number];
  /** Extra draw calls in the near layer (such as a near terrain parcel): if this candidate is detailed. */
  extraDraws?: number;
  /** Extra triangles in the near layer (near terrain parcel). */
  extraTris?: number;
}

export interface LodPlan {
  scale: number;
  tris: number;
  draws: number;
  /** The budget is exceeded even at the smallest scale. */
  over: boolean;
}

export const MIN_SCALE = 0.15;

export function scaledLod(base: LodOptions, scale: number): LodOptions {
  return { nearM: base.nearM * scale, farM: base.farM * scale, hysteresis: base.hysteresis };
}

/** Total estimated cost at the given scale. */
export function costAt(cands: readonly LodCandidate[], base: LodOptions, scale: number): { tris: number; draws: number } {
  const o = scaledLod(base, scale);
  let tris = 0;
  let draws = 0;
  for (const c of cands) {
    if (!c.visible) continue;
    const lod = chooseLod(c.d, null, false, false, o);
    tris += c.tris[lod];
    if (lod < 2) {
      draws += 1 + (c.extraDraws ?? 0);
      tris += c.extraTris ?? 0;
    }
  }
  return { tris, draws };
}

/** Largest scale that meets the budget (binary search; cost grows monotonically with scale). */
export function planLodScale(cands: readonly LodCandidate[], budget: Budget, base: LodOptions, ceiling = 1): LodPlan {
  const fit = (s: number) => {
    const c = costAt(cands, base, s);
    return c.tris <= budget.tris && c.draws <= budget.draws;
  };
  if (fit(ceiling)) return { scale: ceiling, ...costAt(cands, base, ceiling), over: false };
  if (!fit(MIN_SCALE)) return { scale: MIN_SCALE, ...costAt(cands, base, MIN_SCALE), over: true };
  let lo = MIN_SCALE;
  let hi = ceiling;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (fit(mid)) lo = mid;
    else hi = mid;
  }
  return { scale: lo, ...costAt(cands, base, lo), over: false };
}

/**
 * Smooths the scale across frames: drops immediately when over budget, rises slowly when there is room
 * (so LOD does not oscillate = flicker).
 */
export class LodScaleController {
  scale = 1;

  /** `step`: the scale is rounded (down) to these steps; it grows at most one step per call. */
  constructor(private readonly step = 0.05) {}

  /** `target`: the plan's scale; `cap`: the adaptive quality ceiling. */
  update(target: number, cap = 1): number {
    const goal = Math.max(MIN_SCALE, Math.floor((Math.min(target, cap) + 1e-9) / this.step) * this.step);
    if (goal < this.scale) this.scale = goal;
    else if (goal > this.scale) this.scale = Math.min(goal, this.scale + this.step);
    return this.scale;
  }
}
