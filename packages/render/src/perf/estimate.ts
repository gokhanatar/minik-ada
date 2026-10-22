import { MAX_REGIONS } from "../objects/regions";

/**
 * Çizim çağrısı tahmini (saf): bütçe testleri ve geliştirici ölçümü için. Sabit kalemler
 * (su, deniz tabanı, gökyüzü, gölge geçişi) + uzak bölgeler + ayrıntılı chunk/parsel + karakterler.
 */

/** Su düzlemi, deniz tabanı, gökyüzü kubbesi/bulut, seçim/hayalet gibi kare başına sabit çizimler. */
export const FIXED_DRAWS = 8;

export interface DrawInput {
  /** Ayrıntılı (LOD0/LOD1) çizilen chunk sayısı. */
  detailChunks: number;
  /** Ayrıntılı çizilen arazi parseli sayısı. */
  detailParcels: number;
  /** Uzak katman bölge sayısı (<= MAX_REGIONS). */
  farRegions: number;
  /** Çizilen karakter/hayvan/balon çizimleri. */
  actors?: number;
  /** Gölge haritasına giren mesh sayısı (ikinci geçiş). */
  shadowCasters?: number;
}

export function estimateDrawCalls(i: DrawInput): number {
  return FIXED_DRAWS + Math.min(i.farRegions, MAX_REGIONS) + i.detailChunks + i.detailParcels + (i.actors ?? 0) + (i.shadowCasters ?? 0);
}

/** docs/00 §7.6 çizim çağrısı tavanları. */
export const DRAW_CAP = { min: 120, mid: 180, top: 250 } as const;
/** docs/00 §7.6 görünür üçgen tavanları. */
export const TRI_CAP = { min: 150_000, mid: 300_000, top: 500_000 } as const;
