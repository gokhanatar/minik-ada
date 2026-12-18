import type { PurchaseRecord } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { checkSpendLimit, effectiveLimit, monthKey, SPEND_LIMIT_DEFAULT, spentThisMonth } from "./parent-gate-spend";

// 2026-10-15 12:00 UTC and 2026-11-15 12:00 UTC.
const OCT = Date.UTC(2026, 9, 15, 12);
const NOV = Date.UTC(2026, 10, 15, 12);

const rec = (over: Partial<PurchaseRecord>): PurchaseRecord => ({ defIx: 0, productId: "iap.pack.founder_01", store: "fake", state: "owned", txIdHash: "", at: OCT, grantedKeys: [], price: 5000, currency: "TRY", ...over });

describe("aylık harcama sınırı", () => {
  it("varsayılan 250, 0 = kapalı", () => {
    expect(effectiveLimit(undefined)).toBe(SPEND_LIMIT_DEFAULT);
    expect(effectiveLimit(0)).toBeNull();
    expect(checkSpendLimit({ limit: 0, records: [], priceMinor: 10_000_000, currency: "TRY", nowMs: OCT, tzOffsetMin: 180 })).toEqual({ ok: true, remainingMinor: null });
  });

  it("yalnızca bu ayın, sahip olunan, aynı para birimindeki kayıtlar sayılır", () => {
    const records = [rec({}), rec({ at: NOV }), rec({ state: "refunded" }), rec({ currency: "USD" }), rec({ price: undefined, currency: undefined })];
    expect(spentThisMonth(records, OCT, 180, "TRY")).toBe(5000);
  });

  it("sınır aşılırsa reddeder, tam sınırda izin verir", () => {
    const records = [rec({ price: 20_000 })];
    expect(checkSpendLimit({ limit: 250, records, priceMinor: 5000, currency: "TRY", nowMs: OCT, tzOffsetMin: 180 })).toEqual({ ok: true, remainingMinor: 0 });
    expect(checkSpendLimit({ limit: 250, records, priceMinor: 5001, currency: "TRY", nowMs: OCT, tzOffsetMin: 180 })).toEqual({ ok: false, reason: "limit", remainingMinor: 5000 });
  });

  it("ay anahtarı yerel saat dilimine göre değişir (TR gece yarısı)", () => {
    const lastMinute = Date.UTC(2026, 9, 31, 21, 30); // TR: November 1, 00:30
    expect(monthKey(lastMinute, 0)).not.toBe(monthKey(lastMinute, 180));
  });
});
