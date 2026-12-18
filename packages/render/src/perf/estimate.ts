import { MAX_REGIONS } from "../objects/regions";

/**
 * Draw call estimate (pure): for budget tests and developer measurement. Fixed items (water, seabed,
 * sky, shadow pass) + far regions + detailed chunks/parcels + characters.
 */

/** Fixed per-frame draws such as the water plane, seabed, sky dome/clouds, selection/ghost. */
export const FIXED_DRAWS = 8;

export interface DrawInput {
  /** Number of chunks drawn in detail (LOD0/LOD1). */
  detailChunks: number;
  /** Number of terrain parcels drawn in detail. */
  detailParcels: number;
  /** Far layer region count (<= MAX_REGIONS). */
  farRegions: number;
  /** Character/animal/bubble draws. */
  actors?: number;
  /** Number of meshes entering the shadow map (second pass). */
  shadowCasters?: number;
}

export function estimateDrawCalls(i: DrawInput): number {
  return FIXED_DRAWS + Math.min(i.farRegions, MAX_REGIONS) + i.detailChunks + i.detailParcels + (i.actors ?? 0) + (i.shadowCasters ?? 0);
}

/** docs/00 §7.6 draw call ceilings. */
export const DRAW_CAP = { min: 120, mid: 180, top: 250 } as const;
/** docs/00 §7.6 visible triangle ceilings. */
export const TRI_CAP = { min: 150_000, mid: 300_000, top: 500_000 } as const;
