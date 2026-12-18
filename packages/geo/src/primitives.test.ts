import { describe, expect, it } from "vitest";
import {
  arcNodes,
  bounds,
  capsule,
  checkMesh,
  cylinder,
  extrude,
  hashMesh,
  lathe,
  merge,
  mirror,
  offsetShell,
  paint,
  path,
  rectOutline,
  rotate,
  roundedBox,
  sphere,
  superellipsoid,
  sweep,
  toneColor,
  torus,
  translate,
  triCount,
  type Detail,
  type Mesh,
} from "./index";

const DETAILS: Detail[] = [0, 1, 2];

/** Every primitive at three detail levels; convex shapes assumed centered at the origin are flagged. */
const SHAPES: { name: string; make: (d: Detail) => Mesh; convex: boolean }[] = [
  { name: "roundedBox", make: (d) => roundedBox([1, 0.5, 0.7], 0.08, { detail: d }), convex: true },
  { name: "roundedBox ince", make: (d) => roundedBox([0.8, 0.06, 0.3], 0.04, { detail: d }), convex: true },
  { name: "roundedBox çubuk", make: (d) => roundedBox([0.08, 0.6, 0.08], 0.04, { detail: d }), convex: true },
  { name: "cylinder", make: (d) => cylinder(0.3, 0.35, 0.6, 0.08, { detail: d }), convex: true },
  { name: "cone", make: (d) => cylinder(0, 0.4, 0.8, 0.08, { detail: d }), convex: true },
  { name: "sphere", make: (d) => sphere(0.4, { detail: d }), convex: true },
  { name: "capsule", make: (d) => capsule(0.1, 0.6, { detail: d }), convex: true },
  { name: "superellipsoid", make: (d) => superellipsoid([0.4, 0.3, 0.35], 0.6, 0.7, { detail: d }), convex: true },
  { name: "torus", make: (d) => torus(0.4, 0.1, 360, { detail: d }), convex: false },
  { name: "torus yarım", make: (d) => torus(0.3, 0.05, 180, { detail: d }), convex: false },
  {
    name: "lathe vazo",
    make: (d) => lathe([[0, 0], { p: [0.2, 0], r: 0.04 }, [0.25, 0.3], { p: [0.15, 0.5], r: 0.04 }, [0, 0.5]], { detail: d, round: 0.04 }),
    convex: false,
  },
  { name: "sweep boru", make: (d) => sweep(arcNodes([0, 0], 0.04, 0, 360, d).slice(0, -1), path.arc([0, 0, 0], 0.3, 0, 180, 8, "xy"), { detail: d }), convex: false },
  { name: "extrude", make: (d) => extrude(rectOutline(0.6, 0.4), 0.1, { detail: d, bevel: 0.04 }), convex: true },
];

function centroid(m: Mesh): [number, number, number] {
  const b = bounds(m);
  return [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2];
}

describe("ilkel şekiller", () => {
  for (const s of SHAPES) {
    for (const d of DETAILS) {
      it(`${s.name} detail ${d}: sağlam mesh`, () => {
        const m = paint(s.make(d), toneColor("clay", 2));
        expect(triCount(m)).toBeGreaterThan(0);
        expect(checkMesh(m)).toEqual([]);
        for (let i = 0; i < m.indices.length; i++) expect(m.indices[i]).toBeLessThan(m.positions.length / 3);
      });
    }
    it(`${s.name}: belirleyici (bayt-eşit)`, () => {
      expect(hashMesh(s.make(0))).toBe(hashMesh(s.make(0)));
      expect(Array.from(new Uint8Array(s.make(1).positions.buffer))).toEqual(Array.from(new Uint8Array(s.make(1).positions.buffer)));
    });
    it(`${s.name}: ayrıntı azaldıkça üçgen azalır`, () => {
      const [a, b, c] = DETAILS.map((d) => triCount(s.make(d)));
      expect(b).toBeLessThan(a!);
      expect(c).toBeLessThanOrEqual(b!);
    });
    if (s.convex) {
      it(`${s.name}: normaller dışa bakar`, () => {
        const m = s.make(0);
        const c = centroid(m);
        let bad = 0;
        for (let i = 0; i < m.positions.length; i += 3) {
          const dx = m.positions[i]! - c[0], dy = m.positions[i + 1]! - c[1], dz = m.positions[i + 2]! - c[2];
          if (dx * m.normals[i]! + dy * m.normals[i + 1]! + dz * m.normals[i + 2]! < -1e-6) bad++;
        }
        expect(bad).toBe(0);
      });
    }
  }

  it("roundedBox ölçüsü tam", () => {
    const b = bounds(roundedBox([1, 0.5, 0.7], 0.08));
    expect(b.min[0]).toBeCloseTo(-0.5, 6);
    expect(b.max[1]).toBeCloseTo(0.25, 6);
    expect(b.max[2]).toBeCloseTo(0.35, 6);
  });

  it("roundedBox LOD0 üçgen sayıları (3 ve 2 dilimli pah)", () => {
    expect(triCount(roundedBox([1, 1, 1], 0.08))).toBe(12 + 12 * 6 + 8 * 9);
    expect(triCount(roundedBox([1, 1, 1], 0.04))).toBe(12 + 12 * 4 + 8 * 4);
    expect(triCount(roundedBox([1, 1, 1], 0.04, { detail: 2 }))).toBe(12);
  });

  it("pah alt sınırı zorunlu", () => {
    expect(() => roundedBox([1, 1, 1], 0.02)).toThrow();
    expect(() => cylinder(0.2, 0.2, 0.5, 0.01)).toThrow();
  });

  it("tam yuvarlak eksen pah denetiminden muaf, normal pah kaydedilir", () => {
    expect(roundedBox([1, 1, 1], 0.08).bevelMin).toBeCloseTo(0.08);
    expect(roundedBox([1, 0.06, 1], 0.04).bevelMin).toBe(Infinity);
  });

  it("aynalama sarımı korur", () => {
    const m = translate(cylinder(0.1, 0.2, 0.4, 0.04), [0.5, 0, 0]);
    expect(checkMesh(mirror(m, "x"))).toEqual([]);
    expect(checkMesh(rotate(m, [30, 45, 10]))).toEqual([]);
  });

  it("birleştirme indeksleri öteler", () => {
    const a = roundedBox([1, 1, 1], 0.08);
    const b = sphere(0.3);
    const m = merge(a, translate(b, [2, 0, 0]));
    expect(triCount(m)).toBe(triCount(a) + triCount(b));
    expect(checkMesh(m)).toEqual([]);
  });

  it("ofset kabuk yüzeyi dışa öteler", () => {
    const m = sphere(0.5);
    const s = offsetShell(m, 0.05);
    const b = bounds(s);
    expect(b.max[1]).toBeCloseTo(0.55, 4);
    expect(s.indices).toBe(m.indices);
  });
});
