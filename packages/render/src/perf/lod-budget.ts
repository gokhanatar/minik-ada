import { chooseLod, type LodOptions } from "../objects/lod";

/**
 * Üçgen ve çizim çağrısı bütçesi denetleyicisi (docs/00 §7.6-7.7). LOD eşikleri (yakın/uzak
 * mesafe) tek bir ölçekle daraltılır: ölçek küçüldükçe daha az chunk ayrıntılı çizilir, kalanı
 * uzak katmana (birleşik, sadeleşmiş) düşer. Saf; görünümün tahminlerini alır, ölçek döndürür.
 */

export interface Budget {
  /** Ayarlanabilir kısmın (yakın/orta chunk + yakın arazi) görünür üçgen üst sınırı. */
  tris: number;
  /** Ayarlanabilir çizim çağrısı üst sınırı (yakın/orta chunk + yakın arazi parseli). */
  draws: number;
  /** Uzak katmanın (nesne parçaları) toplam üçgen bütçesi; chunk sayısına bölünür. */
  farTris: number;
}

/** docs/00 §7.6 katmanları; uzak katman (<=36), su, gökyüzü ve karakter payı düşülmüş değerler. */
export const BUDGET_MIN: Budget = { tris: 90_000, draws: 56, farTris: 60_000 };
export const BUDGET_MID: Budget = { tris: 200_000, draws: 110, farTris: 110_000 };
export const BUDGET_TOP: Budget = { tris: 360_000, draws: 170, farTris: 200_000 };

/** Bir chunk'ın uzak parçası için üçgen üst sınırı: toplam bütçe chunk sayısına bölünür (alt/üst kırpmalı). */
export function farTrisPerChunk(farTris: number, chunks: number): number {
  return Math.max(60, Math.min(4000, Math.floor(farTris / Math.max(1, chunks))));
}

export interface LodCandidate {
  /** Kameraya uzaklık (m). */
  d: number;
  /** Görüş alanında mı (dışındakiler hiçbir bütçeye girmez). */
  visible: boolean;
  /** Tahmini üçgen: LOD0, LOD1, uzak katman. */
  tris: readonly [number, number, number];
  /** Yakın katmanda ek çizim çağrısı (yakın arazi parseli gibi): bu aday ayrıntılıysa. */
  extraDraws?: number;
  /** Yakın katmandaki ek üçgen (yakın arazi parseli). */
  extraTris?: number;
}

export interface LodPlan {
  scale: number;
  tris: number;
  draws: number;
  /** En küçük ölçekte bile bütçe aşıldı. */
  over: boolean;
}

export const MIN_SCALE = 0.15;

export function scaledLod(base: LodOptions, scale: number): LodOptions {
  return { nearM: base.nearM * scale, farM: base.farM * scale, hysteresis: base.hysteresis };
}

/** Verilen ölçekte toplam tahmini maliyet. */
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

/** Bütçeyi karşılayan en büyük ölçek (ikili arama; maliyet ölçekle tekdüze artar). */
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
 * Ölçeği kareler arasında yumuşatır: bütçe aşılırken hemen düşer, boşalınca yavaş artar
 * (LOD gidip gelmesi = titreme olmasın).
 */
export class LodScaleController {
  scale = 1;

  /** `step`: ölçek bu adımlara yuvarlanır (aşağı); artış her çağrıda en çok bir adım. */
  constructor(private readonly step = 0.05) {}

  /** `target`: planın ölçeği; `cap`: uyarlamalı kalite tavanı. */
  update(target: number, cap = 1): number {
    const goal = Math.max(MIN_SCALE, Math.floor((Math.min(target, cap) + 1e-9) / this.step) * this.step);
    if (goal < this.scale) this.scale = goal;
    else if (goal > this.scale) this.scale = Math.min(goal, this.scale + this.step);
    return this.scale;
  }
}
