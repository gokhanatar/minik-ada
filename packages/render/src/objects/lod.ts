import type { Detail } from "@minik/geo";

/**
 * Chunk başına mesafe LOD'u (ADR 0001: kameraya < 30 m -> LOD0; docs/37 §3.3 histerezis %15).
 * Genel bakışta bütün chunk'lar LOD2 (çok kaba; tüm ada min bütçe 150k üçgen altında).
 * Seçili nesnenin chunk'ı her zaman yakın katmandadır.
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
  // Mevcut katmanda kalma bandı: sınırı ancak %15 aşınca geçilir.
  if (prev === 0 && distM < o.nearM * up) return 0;
  if (prev === 2 && distM > o.farM * down) return 2;
  if (prev === 1 && distM >= o.nearM * down && distM <= o.farM * up) return 1;
  if (distM < o.nearM) return 0;
  if (distM > o.farM) return 2;
  return 1;
}
