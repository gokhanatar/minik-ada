import { describe, expect, it } from "vitest";
import { coinCount, flightAt, makeFlights } from "./fly";

describe("coinCount", () => {
  it("sınırlıdır", () => {
    expect(coinCount(0)).toBe(0);
    expect(coinCount(1)).toBe(1);
    expect(coinCount(15)).toBe(4);
    expect(coinCount(100000)).toBe(8);
  });
});

describe("uçuş", () => {
  const fl = makeFlights(4, { x: 100, y: 400 }, { x: 40, y: 30 });
  it("n parça, kademeli gecikme", () => {
    expect(fl).toHaveLength(4);
    expect(fl[1]!.delay).toBeGreaterThan(fl[0]!.delay);
  });
  it("başlamadan bekler, sonunda hedefte biter", () => {
    const f = fl[2]!;
    expect(flightAt(f, 0).started).toBe(false);
    const end = flightAt(f, f.delay + f.dur + 0.01);
    expect(end.done).toBe(true);
    expect(end.pos.x).toBeCloseTo(40);
    expect(end.pos.y).toBeCloseTo(30);
  });
  it("ortada hedefe yaklaşıyor", () => {
    const f = fl[0]!;
    const mid = flightAt(f, f.delay + f.dur / 2);
    expect(mid.done).toBe(false);
    expect(mid.pos.y).toBeLessThan(f.from.y);
    expect(mid.alpha).toBe(1);
  });
});
