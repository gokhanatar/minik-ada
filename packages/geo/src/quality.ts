/** 0 = LOD0 (tam), 1 = LOD1, 2 = kaba vekil. */
export type Detail = 0 | 1 | 2;

export const KIT_VERSION = 1;
/** 1 cell = 1 m = 16 U (K8). */
export const U_PER_M = 16;

/** docs/48 §8 */
export const BEVEL_MIN = 0.04;
export const BEVEL_FAMILY = [0.04, 0.08, 0.16, 0.32] as const;
export const COLL_EMPTY_MAX = 0.25;
export const COLL_INSET_U = 1;
export const COLL_VOXEL_U = 2;
export const COLL_MAX_BOXES = 4;
export const FOOTPRINT_CELL_FILL = 0.25;
export const SOCKET_FACE_MIN_U2 = 64;
export const SOCKET_MERGE_U = 2;
export const SOCKETS_MAX = 32;
export const LOD1_RATIO_MAX = 0.4;

export const P1 = 0.04;
export const P2 = 0.08;
export const P3 = 0.16;
export const P4 = 0.32;

/** Bevel family selection (docs/35 §3.6): short edge x 0.18, rounded to P1..P4. */
export function familyBevel(shortEdge: number): number {
  const target = Math.min(0.32, Math.max(0.04, shortEdge * 0.18));
  let best: number = BEVEL_FAMILY[0];
  for (const f of BEVEL_FAMILY) if (Math.abs(f - target) < Math.abs(best - target)) best = f;
  return best;
}

/**
 * Bevel segments. docs/35: LOD0 3, LOD1 1, proxy 0. Addition: bevels below P2 get 2 segments at LOD0
 * (on a 4-8 cm arc the 3rd segment is invisible and eats budget) and a straight edge at LOD1 (subpixel at medium
 * distance; only this way does LOD1 / LOD0 <= 0.40 hold).
 */
export function bevelSegs(radius: number, detail: Detail): number {
  const big = radius >= P2 - 1e-9;
  if (detail === 2) return 0;
  if (detail === 1) return big ? 1 : 0;
  return big ? 3 : 2;
}

/**
 * Circumferential segments. docs/35: LOD0 10 if diameter < 0.5 m, otherwise 16. docs/48 §3.5: halved at LOD1.
 * Addition: thin stems under 0.15 m diameter get 8 at LOD0. The proxy (2) is the coarsest.
 */
export function circleSegs(radius: number, detail: Detail): number {
  const d = radius * 2;
  const lod0 = d < 0.15 ? 8 : d < 0.5 ? 10 : 16;
  if (detail === 0) return lod0;
  if (detail === 1) return Math.round(lod0 / 2);
  return d < 0.15 ? 3 : d < 0.5 ? 4 : 6;
}

/** Arc segments: the share of the full-circle segment count proportional to the angle. */
export function arcSegs(radius: number, angleDeg: number, detail: Detail): number {
  return Math.max(1, Math.round((circleSegs(radius, detail) * Math.abs(angleDeg)) / 360));
}
