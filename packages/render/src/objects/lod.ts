import type { Detail } from "@minik/geo";

/**
 * Per-chunk distance LOD (ADR 0001: < 30 m from the camera -> LOD0; docs/37 §3.3 hysteresis 15%).
 * In overview, all chunks are LOD2 (very coarse; the whole island under the 150k-triangle minimum budget).
 * The selected object's chunk is always in the near layer.
 */

export interface LodOptions {
  nearM: number;
  farM: number;
  hysteresis: number;
}

export const DEFAULT_LOD: LodOptions = { nearM: 30, farM: 80, hysteresis: 0.15 };

export function chooseLod(distM: number, prev: Detail | null, overview: boolean, pinned: boolean, o: LodOptions = DEFAULT_LOD): Detail {
  if (pinned) return 0;
  if (overview) return 2;
  const up = 1 + o.hysteresis;
  const down = 1 - o.hysteresis;
  // Band for staying in the current layer: the boundary is crossed only once exceeded by 15%.
  if (prev === 0 && distM < o.nearM * up) return 0;
  if (prev === 2 && distM > o.farM * down) return 2;
  if (prev === 1 && distM >= o.nearM * down && distM <= o.farM * up) return 1;
  if (distM < o.nearM) return 0;
  if (distM > o.farM) return 2;
  return 1;
}
