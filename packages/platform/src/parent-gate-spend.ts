import type { PurchaseRecord } from "@minik/schema";

/**
 * Monthly spending limit (docs/25 §3.9). Setting `player.settings.monthlySpendLimit`: an integer in
 * the major currency unit (TL). Default 250 when unset; 0 = "Off" (no limit). The ledger is the
 * calendar-month (local time) total of non-refunded purchases made from this app; prices are stored
 * in the save as integers in the minor unit (1/100 TL). The limit only sums purchases in the same
 * currency (if the store region changes, the ledger restarts in that currency).
 * Bypassing it by changing the clock is accepted: the real protection is the OS confirmation (docs/25 §5).
 */

export const SPEND_LIMIT_DEFAULT = 250;
export const SPEND_LIMIT_OPTIONS = [0, 100, 250, 500] as const;
/** Major unit to minor unit (1/100 TL). */
const MINOR = 100;

/** Calendar month key (year * 12 + month) in the local time zone; `tzOffsetMin` = minutes from UTC (TR: +180). */
export function monthKey(wallMs: number, tzOffsetMin: number): number {
  const d = new Date(wallMs + tzOffsetMin * 60_000);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}

export function effectiveLimit(setting: number | undefined): number | null {
  const v = setting ?? SPEND_LIMIT_DEFAULT;
  return v <= 0 ? null : v;
}

/** Spent this month (minor unit). Refunded and unacknowledged purchases are not counted. */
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
  /** Store price of the product being purchased (minor unit). */
  priceMinor: number;
  currency: string;
  nowMs: number;
  tzOffsetMin: number;
}

export type SpendCheck = { ok: true; remainingMinor: number | null } | { ok: false; reason: "limit"; remainingMinor: number };

/** If this result is `ok: false`, the "Buy" button sleeps and the way to change the limit is shown (behind the gate). */
export function checkSpendLimit(i: SpendCheckInput): SpendCheck {
  const limit = effectiveLimit(i.limit);
  if (limit === null) return { ok: true, remainingMinor: null };
  const remaining = limit * MINOR - spentThisMonth(i.records, i.nowMs, i.tzOffsetMin, i.currency);
  if (i.priceMinor > remaining) return { ok: false, reason: "limit", remainingMinor: Math.max(0, remaining) };
  return { ok: true, remainingMinor: remaining - i.priceMinor };
}
