import { describe, expect, it } from "vitest";
import { clampBox, dialAngle, dialRest, dialStep, RING, ringLayout } from "./ring-layout";

function minGap(l: ReturnType<typeof ringLayout>, size: number): number {
  let g = Infinity;
  for (let i = 0; i < l.slots.length; i++)
    for (let j = i + 1; j < l.slots.length; j++) {
      const a = l.slots[i]!;
      const b = l.slots[j]!;
      g = Math.min(g, Math.hypot(a.x - b.x, a.y - b.y) - size);
    }
  return g;
}

describe("bağlamsal halka yerleşimi (docs/19 §3.9)", () => {
  it("Kolay (5 x 64 dp) ve Serbest (6 x 56 dp): düğmeler arası >= 8 dp, 320 dp ekrana sığar", () => {
    const easy = ringLayout(5, RING.easy.radius, RING.easy.button, "right");
    const free = ringLayout(6, RING.free.radius, RING.free.button, "right");
    expect(minGap(easy, 64)).toBeGreaterThanOrEqual(7.5);
    expect(minGap(free, 56)).toBeGreaterThanOrEqual(7.5);
    expect(easy.width).toBeLessThanOrEqual(320 - 24);
    expect(free.width).toBeLessThanOrEqual(320 - 24);
  });

  it("sol el düzeni fiziksel aynadır: ilk düğme karşı uçta", () => {
    const r = ringLayout(4, 104, 64, "right");
    const l = ringLayout(4, 104, 64, "left");
    expect(r.slots[0]!.x).toBeGreaterThan(r.width / 2);
    expect(l.slots[0]!.x).toBeLessThan(l.width / 2);
    expect(l.slots[0]!.x).toBe(r.width - r.slots[0]!.x);
  });

  it("kutu görünür alana kıstırılır", () => {
    expect(clampBox(-50, 900, 200, 150, 320, 568, 12)).toEqual({ x: 12, y: 568 - 12 - 150 });
  });
});

describe("döndürme halkası açısı", () => {
  it("ekran açısı saat yönü pozitif; tam tur çevirmek sarmadan birikir", () => {
    expect(dialAngle(0, 0, 10, 0)).toBe(0);
    expect(dialAngle(0, 0, 0, 10)).toBe(90);
    expect(dialStep(170, -170)).toBe(20);
    expect(dialStep(-170, 170)).toBe(-20);
    let total = 0;
    let last = 0;
    for (let a = 10; a <= 360; a += 10) {
      const now = dialAngle(0, 0, Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180));
      total += dialStep(last, now);
      last = now;
    }
    expect(total).toBeCloseTo(360, 6);
    expect(dialRest("right")).toBe(-45);
    expect(dialRest("left")).toBe(-135);
  });
});