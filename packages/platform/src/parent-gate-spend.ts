import type { PurchaseRecord } from "@minik/schema";

/**
 * Aylık harcama sınırı (docs/25 §3.9). Ayar `player.settings.monthlySpendLimit`: ana para birimi
 * cinsinden tamsayı (TL). Ayar yoksa varsayılan 250; 0 = "Kapalı" (sınır yok). Defter, bu
 * uygulamadan yapılan ve iade edilmemiş satın almaların takvim ayı (yerel saat) toplamıdır; fiyatlar
 * kayıtta kuruş (alt birim) tamsayısı olarak durur. Sınır yalnızca aynı para birimindeki satın
 * almaları toplar (mağaza bölgesi değişirse defter o para biriminde yeniden başlar).
 * Saat oynamasıyla atlatılması kabul edilir: asıl koruma işletim sisteminin onayıdır (docs/25 §5).
 */

export const SPEND_LIMIT_DEFAULT = 250;
export const SPEND_LIMIT_OPTIONS = [0, 100, 250, 500] as const;
/** Ana birimden alt birime (kuruş). */
const MINOR = 100;

/** Takvim ayı anahtarı (yıl * 12 + ay) yerel saat dilimine göre; `tzOffsetMin` = UTC'den dakika farkı (TR: +180). */
export function monthKey(wallMs: number, tzOffsetMin: number): number {
  const d = new Date(wallMs + tzOffsetMin * 60_000);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}

export function effectiveLimit(setting: number | undefined): number | null {
  const v = setting ?? SPEND_LIMIT_DEFAULT;
  return v <= 0 ? null : v;
}

/** Bu ay harcanan (alt birim). İade edilen ve onaysız kalan satın almalar sayılmaz. */
export function spentThisMonth(records: readonly PurchaseRecord[], nowMs: number, tzOffsetMin: number, currency: string): number {
  const key = monthKey(nowMs, tzOffsetMin);
  let sum = 0;
  for (const r of records) {
    if (r.state !== "owned" || r.price === undefined || r.currency !== currency) continue;
    if (monthKey(r.at, tzOffsetMin) === key) sum += r.price;
  }
  return sum;
}

export interface SpendCheckInput {
  /** `player.settings.monthlySpendLimit`. */
  limit: number | undefined;
  records: readonly PurchaseRecord[];
  /** Satın alınacak ürünün mağaza fiyatı (alt birim). */
  priceMinor: number;
  currency: string;
  nowMs: number;
  tzOffsetMin: number;
}

export type SpendCheck = { ok: true; remainingMinor: number | null } | { ok: false; reason: "limit"; remainingMinor: number };

/** "Satın al" düğmesi bu sonuç `ok: false` ise uyur ve sınırı değiştirme yolu gösterilir (kapı arkasında). */
export function checkSpendLimit(i: SpendCheckInput): SpendCheck {
  const limit = effectiveLimit(i.limit);
  if (limit === null) return { ok: true, remainingMinor: null };
  const remaining = limit * MINOR - spentThisMonth(i.records, i.nowMs, i.tzOffsetMin, i.currency);
  if (i.priceMinor > remaining) return { ok: false, reason: "limit", remainingMinor: Math.max(0, remaining) };
  return { ok: true, remainingMinor: remaining - i.priceMinor };
}
