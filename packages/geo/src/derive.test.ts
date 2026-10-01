import { describe, expect, it } from "vitest";
import {
  buildRecipe,
  cylinder,
  defineRecipe,
  deriveCollision,
  deriveFootprint,
  merge,
  normalizePivot,
  paint,
  roundedBox,
  stand,
  toneColor,
  translate,
  visualBoundsU,
  type BoxU,
  type Mesh,
} from "./index";

const box = (w: number, h: number, d: number): Mesh => normalizePivot(roundedBox([w, h, d], 0.04));

describe("görsel sınır", () => {
  it("1 x 0.5 x 1 m kutu -> [-8,0,-8]..[8,8,8] U", () => {
    const vb = visualBoundsU(box(1, 0.5, 1));
    expect(vb.min).toEqual([-8, 0, -8]);
    expect(vb.max).toEqual([8, 8, 8]);
  });
});

describe("çarpışma", () => {
  it("tek kutu: görsel sınırdan 1 U içeri, tabanda içeri çekme yok", () => {
    const c = deriveCollision(box(1, 0.5, 1));
    expect(c.boxes).toEqual([{ min: [-7, 0, -7], max: [7, 7, 7] }]);
    expect(c.coarse).toBe(false);
  });

  it("2 x 1 x 1 m kutu", () => {
    const c = deriveCollision(box(2, 1, 1));
    expect(c.boxes).toEqual([{ min: [-15, 0, -7], max: [15, 15, 7] }]);
  });

  it("L biçimi iki kutuya bölünür", () => {
    // 2 m x 0.5 m taban + üstünde bir ucunda 0.5 x 1 m kule
    const base = stand(roundedBox([2, 0.5, 1], 0.04), [0, 0, 0]);
    const tower = stand(roundedBox([0.5, 1, 1], 0.04), [0.75, 0.5, 0]);
    const c = deriveCollision(normalizePivot(merge(base, tower)));
    expect(c.boxes.length).toBe(2);
    const inside = (p: [number, number, number]) =>
      c.boxes.some((b) => [0, 1, 2].every((a) => p[a]! >= b.min[a]! && p[a]! <= b.max[a]!));
    expect(inside([12, 20, 0])).toBe(true); // kule tepesi
    expect(inside([-12, 3, 0])).toBe(true); // taban uzak ucu
    expect(inside([-12, 20, 0])).toBe(false); // tabanın üstündeki boşluk
    expect(Math.max(...c.boxes.map((b) => b.max[1]))).toBe(23);
  });

  it("iç içe geçen parçalar katı dolar", () => {
    const a = roundedBox([1, 1, 1], 0.08);
    const b = translate(roundedBox([1, 1, 1], 0.08), [0.25, 0, 0]);
    const c = deriveCollision(normalizePivot(merge(a, b)));
    expect(c.boxes.length).toBe(1);
    expect(c.boxes[0]).toEqual({ min: [-9, 0, -7], max: [9, 15, 7] });
  });

  it("kutular hep tamsayı ve görsel sınır içinde", () => {
    const m = normalizePivot(merge(cylinder(0.3, 0.4, 0.7, 0.08), translate(roundedBox([0.3, 0.3, 0.9], 0.04), [0, 0.5, 0])));
    const vb = visualBoundsU(m);
    for (const b of deriveCollision(m).boxes) {
      for (let a = 0; a < 3; a++) {
        expect(Number.isInteger(b.min[a])).toBe(true);
        expect(b.min[a]).toBeGreaterThanOrEqual(vb.min[a]!);
        expect(b.max[a]).toBeLessThanOrEqual(vb.max[a]!);
      }
    }
  });
});

describe("ayak izi", () => {
  const fp = (boxes: BoxU[]) => deriveFootprint(boxes);

  it("1x1 m -> tek hücre, pivot hücre ortasında", () => {
    const f = fp([{ min: [-7, 0, -7], max: [7, 7, 7] }]);
    expect([f.w, f.d, f.full, f.parityOk]).toEqual([1, 1, true, true]);
    expect(f.origin).toEqual([-8, -8]);
  });

  it("2x1 m -> 2x1 hücre, x'te pivot hücre kenarında", () => {
    const f = fp([{ min: [-15, 0, -7], max: [15, 15, 7] }]);
    expect([f.w, f.d, f.parityOk]).toEqual([2, 1, true]);
    expect(f.origin).toEqual([-16, -8]);
  });

  it("çok küçük nesne -> 1x1", () => {
    const f = fp([{ min: [-2, 0, -2], max: [2, 4, 2] }]);
    expect([f.w, f.d]).toEqual([1, 1]);
  });

  it("L biçimli taban maske yazar", () => {
    const f = fp([
      { min: [-24, 0, -24], max: [24, 4, -8] },
      { min: [-24, 0, -8], max: [-8, 4, 24] },
    ]);
    expect([f.w, f.d, f.full]).toEqual([3, 3, false]);
    expect(f.mask).toEqual([1, 1, 1, 1, 0, 0, 1, 0, 0]);
  });
});

describe("reçeteden türetme", () => {
  const crate = defineRecipe({
    id: "test.box.crate_01",
    kitVer: 1,
    sizeClass: "small",
    params: { sizeU: { min: 8, max: 32, step: 8, default: 16 } },
    sockets: [{ id: "side", type: "flat", pos: [0.5, 0.5, 0], normal: "+x" }],
    build(ctx, p) {
      const s = p.sizeU / 16;
      return ctx.paint(ctx.roundedBox([s, s, s], 0.04), ctx.color("clay", 2));
    },
  });

  it("kutu reçetesi: çarpışma, ayak izi, üst soket", () => {
    const out = buildRecipe(crate, {}, 0);
    expect(out.meta.visualBounds).toEqual({ min: [-8, 0, -8], max: [8, 16, 8] });
    expect(out.meta.collision).toEqual([{ min: [-7, 0, -7], max: [7, 15, 7] }]);
    expect(out.meta.footprint.w).toBe(1);
    expect(out.meta.height).toBe(16);
    const top = out.meta.sockets.find((s) => s.auto);
    expect(top).toMatchObject({ type: "flat", normal: "+y", pos: [0, 16, 0] });
    expect(out.meta.sockets.find((s) => s.id === "side")).toMatchObject({ pos: [8, 8, 0], normal: "+x" });
  });

  it("parametre kıstırılır ve adıma oturur", () => {
    const out = buildRecipe(crate, { sizeU: 21 }, 0);
    expect(out.params["sizeU"]).toBe(24);
    expect(out.meta.collision).toEqual([{ min: [-11, 0, -11], max: [11, 23, 11] }]);
  });

  it("LOD1 aynı meta, daha az üçgen", () => {
    const a = buildRecipe(crate, {}, 0);
    const b = buildRecipe(crate, {}, 1);
    expect(b.meta).toEqual(a.meta);
    expect(b.tris).toBeLessThan(a.tris);
  });

  it("palet UV'si hücre merkezinde", () => {
    const m = paint(roundedBox([1, 1, 1], 0.04), toneColor("grass", 3));
    expect(m.uvs[0]).toBeCloseTo((4 + 0.5) / 16, 6);
    expect(m.uvs[1]).toBeCloseTo((2 + 0.5) / 16, 6);
  });
});
