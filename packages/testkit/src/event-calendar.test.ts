import { event } from "@minik/core";
import type { EventWindow } from "@minik/schema";
import fc from "fast-check";
import { describe, expect, it } from "vitest";

/** Etkinlik takvimi saf hesapları (docs/28 §3.3, §3.7, §6-1/6): tarih parçaları, pencere, hafta, kur. */

const HARVEST: EventWindow = { startMonth: 9, startDay: 20, days: 42, repeatYearly: true };
const WINTER: EventWindow = { startMonth: 12, startDay: 10, days: 42, repeatYearly: true };
const d = (year: number, month: number, day: number) => ({ year, month, day });

describe("takvim", () => {
  it("gün numarası: epok ve bilinen tarihler, artık yıl", () => {
    expect(event.dayNumber(1970, 1, 1)).toBe(0);
    expect(event.dayNumber(2000, 3, 1)).toBe(11017);
    expect(event.dayNumber(2028, 3, 1) - event.dayNumber(2028, 2, 28)).toBe(2); // 2028 artık
    expect(event.validDate(d(2027, 2, 29))).toBe(false);
    expect(event.validDate(d(2028, 2, 29))).toBe(true);
  });

  it("Hasat penceresi 20 Eylül - 31 Ekim, iki uç dahil", () => {
    expect(event.windowYearAt(HARVEST, d(2027, 9, 19))).toBeNull();
    expect(event.windowYearAt(HARVEST, d(2027, 9, 20))).toBe(2027);
    expect(event.windowYearAt(HARVEST, d(2027, 10, 31))).toBe(2027);
    expect(event.windowYearAt(HARVEST, d(2027, 11, 1))).toBeNull();
  });

  it("yıl geçişini kapsayan pencere başladığı yılın örneğidir", () => {
    expect(event.windowYearAt(WINTER, d(2027, 12, 10))).toBe(2027);
    expect(event.windowYearAt(WINTER, d(2028, 1, 20))).toBe(2027);
    expect(event.windowYearAt(WINTER, d(2028, 1, 21))).toBeNull();
    expect(event.windowYearAt(WINTER, d(2027, 1, 5))).toBe(2026);
  });

  it("hafta indeksi pazartesi başlar, yıl geçişinde süreklidir (53. hafta tekrarı yok)", () => {
    expect(event.weekOf(d(1970, 1, 5))).toBe(0);
    expect(event.weekOf(d(1970, 1, 11))).toBe(0);
    expect(event.weekOf(d(1970, 1, 12))).toBe(1);
    // 2027-12-27 pazartesi ... 2028-01-02 pazar aynı hafta; 2028-01-03 sonraki.
    expect(event.weekOf(d(2028, 1, 2))).toBe(event.weekOf(d(2027, 12, 27)));
    expect(event.weekOf(d(2028, 1, 3))).toBe(event.weekOf(d(2027, 12, 27)) + 1);
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 60_000 }), (n) => {
        // Ardışık günlerde hafta ya aynı kalır ya 1 artar.
        const a = Math.floor((n - event.dayNumber(1970, 1, 5)) / 7);
        const b = Math.floor((n + 1 - event.dayNumber(1970, 1, 5)) / 7);
        return b - a === 0 || b - a === 1;
      }),
    );
  });

  it("tema konumu her zaman 0..51", () => {
    fc.assert(fc.property(fc.integer({ min: -5000, max: 5000 }), (w) => {
      const s = event.themeSlot(w, 52);
      return s >= 0 && s < 52;
    }));
  });

  it("r5(k * g(AS)): docs/28 §3.8 örneği ve tabanlar", () => {
    expect(event.r5g(12, 8)).toBe(60); // Balkabağı 10 palamut -> 600 Sikke
    expect(event.r5g(12, 5)).toBe(35);
    expect(event.r5g(5, 5)).toBe(10);
    expect(event.r5g(1, 5)).toBe(5);
    expect(event.r5g(1, 1)).toBe(5); // en az 5
    for (let as = 1; as < 40; as++) expect(event.r5g(as + 1, 5)).toBeGreaterThanOrEqual(event.r5g(as, 5));
  });
});
