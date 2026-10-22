import { chunkCoords, chunkKey } from "./coords";

/**
 * Uzak katman bölgeleri (saf): chunk'lar bölge ızgarasına gruplanır; bölge sayısı ada ne kadar
 * büyürse büyüsün `maxRegions`ı (docs/00 §7.7: genel bakışta tüm ada <= 36 çizim) aşmaz.
 */

/** docs/00 §7.7 üst sınırı 36; su, deniz ve gökyüzü payı için 24 (tüm ada <= 36 çizim). */
export const MAX_REGIONS = 24;

/** Bölge kenarı (chunk): dolu bölge sayısı `maxRegions` altına inen en küçük değer. */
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

/** Chunk anahtarının bölgesi. */
export function regionOfChunk(key: number, size: number): number {
  const [px, pz] = chunkCoords(key);
  return regionKeyOf(px, pz, size);
}
