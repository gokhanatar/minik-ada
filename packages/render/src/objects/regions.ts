import { chunkCoords, chunkKey } from "./coords";

/**
 * Far layer regions (pure): chunks are grouped into a region grid; however large the island grows,
 * the region count never exceeds `maxRegions` (docs/00 §7.7: the whole island <= 36 draws in overview).
 */

/** docs/00 §7.7 caps this at 36; 24 leaves room for water, seabed and sky (whole island <= 36 draws). */
export const MAX_REGIONS = 24;

/** Region edge (in chunks): the smallest value that brings the occupied region count below `maxRegions`. */
export function pickRegionSize(keys: Iterable<number>, maxRegions = MAX_REGIONS): number {
  const coords: Array<[number, number]> = [];
  for (const k of keys) coords.push(chunkCoords(k));
  if (coords.length === 0) return 1;
  for (let r = 1; r <= 128; r++) {
    const seen = new Set<number>();
    for (const [px, pz] of coords) {
      seen.add(regionKeyOf(px, pz, r));
      if (seen.size > maxRegions) break;
    }
    if (seen.size <= maxRegions) return r;
  }
  return 128;
}

export function regionKeyOf(px: number, pz: number, size: number): number {
  return chunkKey(Math.floor(px / size), Math.floor(pz / size));
}

/** Region of a chunk key. */
export function regionOfChunk(key: number, size: number): number {
  const [px, pz] = chunkCoords(key);
  return regionKeyOf(px, pz, size);
}
