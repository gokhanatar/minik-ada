/** 0 = LOD0 (tam), 1 = LOD1, 2 = kaba vekil. */
export type Detail = 0 | 1 | 2;

export const KIT_VERSION = 1;
/** 1 hücre = 1 m = 16 U (K8). */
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

/** Pah ailesi seçimi (docs/35 §3.6): kısa kenar x 0.18, P1..P4'e yuvarla. */
export function familyBevel(shortEdge: number): number {
  const target = Math.min(0.32, Math.max(0.04, shortEdge * 0.18));
  let best: number = BEVEL_FAMILY[0];
  for (const f of BEVEL_FAMILY) if (Math.abs(f - target) < Math.abs(best - target)) best = f;
  return best;
}

/**
 * Pah dilimi. docs/35: LOD0 3, LOD1 1, vekil 0. Ek: P2 altındaki pahlar LOD0'da 2 dilim
 * (4-8 cm'lik yayda 3. dilim görünmez, bütçeyi yer) ve LOD1'de düz kenar (orta mesafede
 * alt piksel; LOD1 / LOD0 <= 0.40 ancak böyle tutar).
 */
export function bevelSegs(radius: number, detail: Detail): number {
  const big = radius >= P2 - 1e-9;
  if (detail === 2) return 0;
  if (detail === 1) return big ? 1 : 0;
  return big ? 3 : 2;
}

/**
 * Çevre dilimi. docs/35: LOD0 çap < 0.5 m ise 10, değilse 16. docs/48 §3.5: LOD1'de yarıya.
 * Ek: çapı 0.15 m altındaki ince saplar LOD0'da 8. Vekil (2) en kaba.
 */
export function circleSegs(radius: number, detail: Detail): number {
  const d = radius * 2;
  const lod0 = d < 0.15 ? 8 : d < 0.5 ? 10 : 16;
  if (detail === 0) return lod0;
  if (detail === 1) return Math.round(lod0 / 2);
  return d < 0.15 ? 3 : d < 0.5 ? 4 : 6;
}

/** Yay dilimi: tam çember diliminin açıyla orantılı payı. */
export function arcSegs(radius: number, angleDeg: number, detail: Detail): number {
  return Math.max(1, Math.round((circleSegs(radius, detail) * Math.abs(angleDeg)) / 360));
}
