import { describe, expect, it } from "vitest";
import { deltaE2000, hexToRgb, rgbToLab, simulate } from "./grammar/color.ts";
import { area, bbox, flatten, signedArea, toD } from "./grammar/geom.ts";
import { radiusFor, RADIUS_FAMILY } from "./grammar/grid.ts";
import { arc, arrow, burst, capsule, disc, dome, drop, leaf, rbox, ring, SHAPE_KINDS, wave, wedge, type Shape } from "./grammar/shapes.ts";

const all = (): Shape[] => [
  rbox({ w: 20, h: 12 }),
  capsule({ len: 20, angle: 30 }),
  disc({ d: 12 }),
  ring({ d: 20 }),
  arc({ r: 14, a0: 180, a1: 445 }),
  drop({ h: 30, w: 20 }),
  arrow({ len: 22, head: 12, both: true }),
  wedge({ base: 20, h: 14, r: 4 }),
  leaf({ len: 20, w: 10, angle: -40 }),
  burst({ n: 8, d: 34, di: 24, profile: "gear" }),
  wave({ len: 30, amp: 2, periods: 1.5 }),
  dome({ d: 30, cut: 0.55 }),
];

describe("çizim grameri", () => {
  it("12 temel şeklin hepsi üretilir", () => {
    expect(SHAPE_KINDS).toHaveLength(12);
    expect(new Set(all().map((s) => s.kind))).toEqual(new Set(SHAPE_KINDS));
  });

  it("üreteçler determinist: aynı parametre aynı yol", () => {
    const a = all().map((s) => toD(s.at(24, 24).path));
    const b = all().map((s) => toD(s.at(24, 24).path));
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(a.length);
  });

  it("halka deliği ters yönde yazılır, alan doğru", () => {
    const d = toD(ring({ d: 20 }).path);
    expect(d.match(/M/g)).toHaveLength(2);
    expect(Math.abs(area(ring({ d: 20, t: 4 }).path) / (Math.PI * (100 - 36)) - 1)).toBeLessThan(0.01);
  });

  it("çapa ve sınır kutusu tutarlı", () => {
    const b = bbox(disc({ d: 12 }).at(10, 20).path);
    expect(b.x0).toBeCloseTo(4, 1);
    expect(b.y1).toBeCloseTo(26, 1);
    const r = rbox({ w: 20, h: 10 }).at(24, 24).rot(90).box;
    expect(r.x1 - r.x0).toBeCloseTo(10, 1);
    expect(r.y1 - r.y0).toBeCloseTo(20, 1);
  });

  it("aynalama yönü çevirir, alan korunur", () => {
    const s = drop({ h: 30, w: 20, angle: 30 }).at(20, 24);
    const m = s.flipX(24);
    expect(area(m.path)).toBeCloseTo(area(s.path), 3);
    const p0 = flatten(s.path)[0] ?? [];
    const p1 = flatten(m.path)[0] ?? [];
    expect(Math.sign(signedArea(p0))).toBe(-Math.sign(signedArea(p1)));
  });

  it("köşe yarıçapı ailesi kısa kenara göre seçilir", () => {
    expect(radiusFor(8)).toBe(2);
    expect(radiusFor(12)).toBe(4);
    expect(radiusFor(20)).toBe(8);
    expect(radiusFor(36)).toBe(12);
    expect(RADIUS_FAMILY).toEqual([2, 4, 8, 12]);
  });
});

describe("renk bilimi", () => {
  it("CIEDE2000 Sharma test verisi", () => {
    expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
    expect(deltaE2000([50, -1.3802, -84.2814], [50, 0, -82.7485])).toBeCloseTo(1.0, 3);
    expect(deltaE2000([2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514])).toBeCloseTo(0.9082, 3);
  });

  it("Machado simülasyonu kırmızı-yeşil ayrımını döteranopide daraltır", () => {
    const red = hexToRgb("#D9483F");
    const green = hexToRgb("#4FB86A");
    const n = deltaE2000(rgbToLab(red), rgbToLab(green));
    const d = deltaE2000(rgbToLab(simulate(red, "deutan")), rgbToLab(simulate(green, "deutan")));
    expect(d).toBeLessThan(n / 2);
  });
});
