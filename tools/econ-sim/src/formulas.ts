import type { SimConfig } from "./config";

/**
 * Saf formüller (docs/24, docs/09, docs/11). Kural kopyası olmasın diye AS eşikleri core ile
 * test edilerek eşitlenir (`formulas.test.ts`); geri kalanı core'da henüz yoktur.
 */

/** docs/24 §3.3: kümülatif CP eşikleri; dizin = AS (0 ve 1 -> 0). */
export function asThresholds(cfg: SimConfig): number[] {
  const { base, exp, lateFrom, lateGrowth, max, early } = cfg.as;
  const t: number[] = [0, 0];
  for (let n = 2; n <= max; n++) {
    const e = early[n] ?? 1;
    const b = base * Math.pow(n, exp) * e;
    t.push(Math.round(n > lateFrom ? b * Math.pow(lateGrowth, n - lateFrom) : b));
  }
  return t;
}

/** Verilen CP ve tavan için AS (core `levelForCp` ile aynı kural). */
export function levelFor(cp: number, cap: number, thr: readonly number[]): number {
  let level = 1;
  const top = Math.min(cap, thr.length - 1);
  for (let n = 2; n <= top; n++) {
    if (cp >= thr[n]!) level = n;
    else break;
  }
  return level;
}

/** docs/24 §3.5: `g(AS) = 1.20^(AS-1)`. */
export const gScale = (cfg: SimConfig, as: number): number => Math.pow(cfg.sikke.gBase, as - 1);

/** 5'in katına yuvarlama (`r5`). */
export const r5 = (x: number): number => Math.round(x / 5) * 5;
export const round10 = (x: number): number => Math.round(x / 10) * 10;

/** docs/09 §3.4 yuvarlama: 1.000 altı 10'a, 10.000 altı 50'ye, 100.000 altı 500'e, üstü 5.000'e. */
export function parcelRound(x: number): number {
  const step = x < 1000 ? 10 : x < 10000 ? 50 : x < 100000 ? 500 : 5000;
  return Math.round(x / step) * step;
}

/** docs/09 §3.4: `P(n) = 200 * 1.35^n`; aday parçalı eğri (docs/24 §8 madde 4) yapılandırmayla. */
export function parcelPrice(cfg: SimConfig, n: number): number {
  const p = cfg.parcel;
  const adj = p.adjust?.[n];
  if (adj !== undefined) return adj;
  if (p.useCandidate && n > p.candidate.from) {
    const knee = p.base * Math.pow(p.growth, p.candidate.from);
    return parcelRound(knee * Math.pow(p.candidate.growth, n - p.candidate.from));
  }
  return parcelRound(p.base * Math.pow(p.growth, n));
}

/** docs/11 §3.2 D5: `Sikke(L) = yuvarla10(base * 1.6^(L-1))`. */
export const upgradeSikke = (cfg: SimConfig, base: number, level: number): number => round10(base * Math.pow(cfg.building.growth, level - 1));

/** docs/24 §3.3: L6/L7 kapıları. */
export const l6Gate = (cfg: SimConfig, acilis: number): number => Math.min(Math.max(acilis + cfg.building.l6Gate.off, cfg.building.l6Gate.floor), cfg.building.l6Gate.cap);
export const l7Gate = (cfg: SimConfig, acilis: number): number => Math.min(Math.max(acilis + cfg.building.l7Gate.off, cfg.building.l7Gate.floor), cfg.building.l7Gate.cap);

/** docs/24 §3.1, §3.2 kural 3: yaratım CP'si (sıra çarpanı ve alt sınır dahil). `order` 1 tabanlı. */
export function creationCp(cfg: SimConfig, newTypes: number, parts: number, order: number): number {
  const k = cfg.cp.creation;
  if (parts < k.minParts) return 0;
  const raw = k.base + k.perNewType * Math.min(newTypes, k.newTypeCap) + (parts >= k.bigAt ? k.bigBonus : 0);
  let f = 1;
  for (const [upTo, factor] of k.orderFactor) {
    if (order <= upTo) {
      f = factor;
      break;
    }
  }
  return Math.max(k.floor, Math.floor(raw * f));
}

/** docs/24 §3.2 kural 2: kopya CP (peak = yerleştirmeden önceki zirve; 0 = ilk kopya). Aşağı yuvarlama. */
export function copyCp(cfg: SimConfig, base: number, peak: number): number {
  const f = cfg.cp.copyFactor[peak];
  return f === undefined ? 0 : Math.floor(base * f);
}

/** docs/24 §3.2 kural 8: yenilik çarpanı. */
export function novelty(cfg: SimConfig, base: number, repeat: boolean): number {
  if (!repeat || base <= 0) return base;
  return Math.max(cfg.cp.novelty.minCp, Math.floor(base * cfg.cp.novelty.repeatFactor));
}

/** docs/24 §3.5 Sikke kaynakları. */
/** İstek ödülü core `coinReward` ile aynı kural: (taban + eğim x AS + kare x max(0, AS - başlangıç)^2) x z (docs/20 §3.5). */
export const requestSikke = (cfg: SimConfig, as: number, z: number): number => r5((cfg.income.requestBase + cfg.income.requestSlope * as + cfg.income.requestQuad * Math.max(0, as - cfg.income.requestQuadFrom) ** 2) * z);
export const questSikke = (cfg: SimConfig, as: number, k: number): number => r5(cfg.income.questBase * gScale(cfg, as) * k);
export const discoverySikke = (cfg: SimConfig, as: number): number => r5(cfg.income.discovery * gScale(cfg, as));
export const dailySikke = (cfg: SimConfig, as: number): number => r5(cfg.income.daily * gScale(cfg, as));
export const minigameSikke = (cfg: SimConfig, as: number): number => r5(cfg.income.minigame * gScale(cfg, as));
export const recipePrice = (cfg: SimConfig, asReq: number, rarity: number): number => r5(cfg.catalog.recipeBase * gScale(cfg, asReq) * rarity);
export const sellPrice = (cfg: SimConfig, v: number, as: number): number => Math.ceil(v * gScale(cfg, as) * cfg.market.sellFactor);
export const buyPrice = (cfg: SimConfig, v: number, as: number): number => Math.ceil(v * gScale(cfg, as) * cfg.market.buyFactor);

/** docs/24 §3.8 yakınsama şartı: max_r sum_{s != r} 1/T[s]. */
export function convergenceSum(cfg: SimConfig): number {
  const t = Object.values(cfg.effort.regenCost).filter((x): x is number => typeof x === "number");
  let worst = 0;
  for (let i = 0; i < t.length; i++) {
    let s = 0;
    for (let j = 0; j < t.length; j++) if (j !== i) s += 1 / t[j]!;
    worst = Math.max(worst, s);
  }
  return worst;
}
