import { describe, expect, it } from "vitest";
import {
  addMark,
  arch,
  archLegMin,
  bend,
  bounds,
  checkMesh,
  clip,
  cullInterior,
  cylinder,
  DeformError,
  extrude,
  hashMesh,
  lathe,
  merge,
  paint,
  rectOutline,
  roundedBox,
  slice,
  sphere,
  taper,
  toneColor,
  translate,
  triCount,
  twist,
  voxelize,
  wedge,
  type Detail,
  type Mesh,
  type Vec3,
} from "./index";

const DETAILS: Detail[] = [0, 1, 2];
const clay = toneColor("clay", 2);

/** When vertices at the same position are welded, is every edge in exactly two triangles (closed surface)? */
function openEdges(m: Mesh): number {
  const P = m.positions;
  const key = (k: number) => `${Math.round(P[k * 3]! * 1e5)},${Math.round(P[k * 3 + 1]! * 1e5)},${Math.round(P[k * 3 + 2]! * 1e5)}`;
  const ids = new Map<string, number>();
  const vid = (k: number) => {
    const s = key(k);
    let v = ids.get(s);
    if (v === undefined) {
      v = ids.size;
      ids.set(s, v);
    }
    return v;
  };
  const edges = new Map<string, number>();
  for (let t = 0; t < m.indices.length; t += 3) {
    const v = [vid(m.indices[t]!), vid(m.indices[t + 1]!), vid(m.indices[t + 2]!)];
    for (let k = 0; k < 3; k++) {
      const a = v[k]!, b = v[(k + 1) % 3]!;
      if (a === b) continue;
      const e = a < b ? `${a}-${b}` : `${b}-${a}`;
      edges.set(e, (edges.get(e) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const c of edges.values()) if (c !== 2) bad++;
  return bad;
}

function area(m: Mesh): number {
  const P = m.positions;
  let s = 0;
  for (let t = 0; t < m.indices.length; t += 3) {
    const a = m.indices[t]! * 3, b = m.indices[t + 1]! * 3, c = m.indices[t + 2]! * 3;
    const u: Vec3 = [P[b]! - P[a]!, P[b + 1]! - P[a + 1]!, P[b + 2]! - P[a + 2]!];
    const v: Vec3 = [P[c]! - P[a]!, P[c + 1]! - P[a + 1]!, P[c + 2]! - P[a + 2]!];
    s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return s;
}

/** Voxel occupancy in U space (2 U cells). */
function filledAt(m: Mesh, p: Vec3): boolean {
  const g = voxelize(m);
  const c = (a: number) => Math.floor((p[a]! * 16 - g.origin[a]!) / g.size);
  const [x, y, z] = [c(0), c(1), c(2)];
  if (x < 0 || y < 0 || z < 0 || x >= g.n[0] || y >= g.n[1] || z >= g.n[2]) return false;
  return g.occ[x + g.n[0] * (y + g.n[1] * z)] === 1;
}

const mark = (m: Mesh, p: Vec3): Mesh => addMark(m, { kind: "anchor", id: "a", pos: p });
const markPos = (m: Mesh): Vec3 => m.marks.find((k) => k.id === "a")!.pos;

describe("kama", () => {
  for (const apex of [0, 0.25, 0.5, 1]) {
    it(`apex ${apex}: sağlam, kapalı, sınır kutusu tam`, () => {
      for (const d of DETAILS) {
        const m = paint(wedge([1, 0.75, 0.5], apex, { detail: d, bevel: 0.04 }), clay);
        expect(checkMesh(m)).toEqual([]);
        expect(openEdges(m)).toBe(0);
        const b = bounds(m);
        expect(b.min[0]).toBeCloseTo(-0.5, 5);
        expect(b.max[0]).toBeCloseTo(0.5, 5);
        expect(b.min[1]).toBeCloseTo(0, 5);
        expect(b.max[1]).toBeCloseTo(0.75, 5);
        expect(b.max[2]).toBeCloseTo(0.25, 5);
      }
      const [t0, t1, t2] = DETAILS.map((d) => triCount(wedge([1, 0.75, 0.5], apex, { detail: d, bevel: 0.08 })));
      expect(t1).toBeLessThan(t0!);
      expect(t2).toBeLessThanOrEqual(t1!);
    });
  }

  it("eğimli tarafta katı yok, dik tarafta dolu", () => {
    const m = wedge([1, 1, 1], 0);
    expect(filledAt(m, [-0.4, 0.9, 0])).toBe(true);
    expect(filledAt(m, [0.4, 0.9, 0])).toBe(false);
  });

  it("belirleyici", () => {
    expect(hashMesh(wedge([1, 0.5, 1], 0.5))).toBe(hashMesh(wedge([1, 0.5, 1], 0.5)));
  });
});

describe("kemer", () => {
  for (const kind of ["round", "pointed", "flat"] as const) {
    for (const legs of [0, 0.5]) {
      it(`${kind}, ayak ${legs}: sağlam, kapalı, açıklık boş`, () => {
        const rise = kind === "pointed" ? 0.8 : kind === "flat" ? 0.25 : 0.5;
        for (const d of DETAILS) {
          const m = paint(arch(1, rise, 0.25, 0.25, { kind, legs, detail: d }), clay);
          expect(checkMesh(m)).toEqual([]);
          expect(openEdges(m)).toBe(0);
          const b = bounds(m);
          expect(b.min[0]).toBeCloseTo(-0.75, 4);
          expect(b.max[0]).toBeCloseTo(0.75, 4);
          expect(b.min[1]).toBeCloseTo(0, 5);
          const L = Math.max(legs, archLegMin());
          expect(b.max[1]).toBeGreaterThan(L + rise + 0.2);
          expect(b.max[1]).toBeLessThanOrEqual(L + rise + 0.25 + 1e-6);
        }
        const m = arch(1, rise, 0.25, 0.25, { kind, legs });
        expect(filledAt(m, [0, Math.max(legs, archLegMin()) + rise * 0.4, 0])).toBe(false);
        expect(filledAt(m, [-0.62, legs * 0.5 + 0.06, 0])).toBe(true);
      });
    }
  }
});

describe("delikli ekstrüzyon", () => {
  it("pencereli duvar tek parça: sağlam, kapalı, delik boş", () => {
    const hole = rectOutline(0.75, 0.75).map(([x, y]) => [x, y + 0.2] as [number, number]);
    for (const d of DETAILS) {
      const m = paint(extrude(rectOutline(2, 2), 0.25, { detail: d, bevel: 0.04, holes: [hole] }), clay);
      expect(checkMesh(m)).toEqual([]);
      expect(openEdges(m)).toBe(0);
    }
    const m = translate(extrude(rectOutline(2, 2), 0.25, { holes: [hole] }), [0, 1, 0]);
    expect(filledAt(m, [0, 1.2, 0])).toBe(false);
    expect(filledAt(m, [-0.8, 0.3, 0])).toBe(true);
    const plain = extrude(rectOutline(2, 2), 0.25);
    expect(area(m)).toBeLessThan(area(plain) + 4 * 0.75 * 0.25);
  });

  it("iki delik ve yuvarlak delik", () => {
    const circle: [number, number][] = Array.from({ length: 12 }, (_, i) => [0.5 + 0.3 * Math.cos((i * Math.PI) / 6), 0.3 * Math.sin((i * Math.PI) / 6)]);
    const sq = rectOutline(0.4, 0.4).map(([x, y]) => [x - 0.5, y] as [number, number]);
    const m = paint(extrude(rectOutline(2, 1), 0.2, { holes: [circle, sq] }), clay);
    expect(checkMesh(m)).toEqual([]);
    expect(openEdges(m)).toBe(0);
  });
});

describe("torna kapakları", () => {
  it("yarım dönüş kapaklı: kapalı ve sağlam", () => {
    for (const d of DETAILS) {
      const m = paint(lathe([[0, 0], { p: [0.4, 0], r: 0.04 }, { p: [0.4, 0.6], r: 0.04 }, [0, 0.6]], { detail: d, arcDeg: 180, caps: true }), clay);
      expect(checkMesh(m)).toEqual([]);
      expect(openEdges(m)).toBe(0);
    }
  });
});

describe("kırpma", () => {
  it("düzlem: tutulan taraf düzlemin altında, kesik noktalar düzlemde", () => {
    const s = sphere(0.5);
    const c = clip(s, { normal: [0, 1, 0], offset: 0.1 });
    expect(checkMesh(paint(c, clay))).toEqual([]);
    const b = bounds(c);
    expect(b.max[1]).toBeCloseTo(0.1, 5);
    expect(b.min[1]).toBeCloseTo(-0.5, 5);
    expect(triCount(c)).toBeLessThan(triCount(s));
  });

  it("kutu içi + kutu dışı = tüm yüzey", () => {
    const m = roundedBox([1, 1, 1], 0.08);
    const box = { min: [-0.2, -0.7, -0.2] as Vec3, max: [0.7, 0.3, 0.7] as Vec3 };
    const a = clip(m, box);
    const o = clip(m, { ...box, keep: "outside" });
    expect(area(a) + area(o)).toBeCloseTo(area(m), 4);
    expect(checkMesh(paint(a, clay))).toEqual([]);
    expect(checkMesh(paint(o, clay))).toEqual([]);
  });

  it("dilimleme yüzeyi bozmaz: alan aynı, kapalılık korunur", () => {
    const m = roundedBox([2, 0.5, 0.5], 0.08);
    const s = slice(m, "x", [-0.5, 0, 0.5]);
    expect(triCount(s)).toBeGreaterThan(triCount(m));
    expect(area(s)).toBeCloseTo(area(m), 5);
    expect(openEdges(s)).toBe(0);
    expect(checkMesh(paint(s, clay))).toEqual([]);
  });
});

describe("deformasyon", () => {
  it("bükme: boy korunur, uç doğru yere gider, kapalı kalır", () => {
    const L = 2;
    const R = L / (Math.PI / 2);
    const m = mark(roundedBox([L, 0.25, 0.25], 0.04), [1, 0, 0]);
    for (const d of DETAILS) {
      const bnt = bend(m, 90, { axis: "x", toward: "z", detail: d });
      expect(checkMesh(paint(bnt, clay))).toEqual([]);
      expect(openEdges(bnt)).toBe(0);
      const p = markPos(bnt);
      expect(p[0]).toBeCloseTo(R * Math.sin(Math.PI / 4), 5);
      expect(p[2]).toBeCloseTo(R * (1 - Math.cos(Math.PI / 4)), 5);
    }
    const [t0, t1] = [0, 1].map((d) => triCount(bend(m, 90, { axis: "x", toward: "z", detail: d as Detail })));
    expect(t1).toBeLessThan(t0!);
  });

  it("bükme: başlangıç ucu sabit, 0 açı aynı mesh, aşırı bükme hata", () => {
    const m = mark(cylinder(0.1, 0.1, 1), [0, -0.5, 0]);
    const b = bend(m, 180, { axis: "y", toward: "x", from: "start" });
    expect(markPos(b)[1]).toBeCloseTo(-0.5, 6);
    expect(markPos(b)[0]).toBeCloseTo(0, 6);
    expect(bend(m, 0)).toBe(m);
    expect(() => bend(roundedBox([0.5, 1, 1], 0.04), 360, { axis: "x", toward: "y" })).toThrow(DeformError);
  });

  it("burma: tepe kesiti döner, taban sabit, kapalı kalır", () => {
    const m = mark(translate(roundedBox([0.5, 2, 0.5], 0.04), [0, 1, 0]), [0.25, 2, 0]);
    const t = twist(m, 90);
    expect(checkMesh(paint(t, clay))).toEqual([]);
    expect(openEdges(t)).toBe(0);
    const p = markPos(t);
    expect(p[0]).toBeCloseTo(0, 5);
    expect(Math.abs(p[2])).toBeCloseTo(0.25, 5);
    expect(bounds(t).min[1]).toBeCloseTo(0, 5);
  });

  it("daraltma: tepe oranla küçülür, keskin özellik bozulmaz", () => {
    const m = mark(roundedBox([1, 1, 1], 0.08), [0.5, 0.5, 0]);
    const t = taper(m, 0.5);
    expect(markPos(t)[0]).toBeCloseTo(0.25, 6);
    expect(checkMesh(paint(t, clay))).toEqual([]);
    expect(openEdges(t)).toBe(0);
    expect(() => taper(m, 0)).toThrow(DeformError);
  });

  it("belirleyici", () => {
    const m = roundedBox([2, 0.3, 0.3], 0.08);
    expect(hashMesh(bend(m, 60))).toBe(hashMesh(bend(m, 60)));
    expect(hashMesh(twist(m, 45, { axis: "x" }))).toBe(hashMesh(twist(m, 45, { axis: "x" })));
  });
});

describe("iç yüz ayıklama", () => {
  const box = (s: number, at: Vec3) => translate(roundedBox([s, s, s], 0.04), at);

  it("ayrık parçalar ve tek kapalı yüzey değişmez", () => {
    const m = merge(box(1, [0, 0, 0]), box(1, [3, 0, 0]));
    expect(triCount(cullInterior(m))).toBe(triCount(m));
    const s = sphere(0.5);
    expect(triCount(cullInterior(s))).toBe(triCount(s));
  });

  it("tamamen içeride kalan parça atılır", () => {
    const big = box(2, [0, 0, 0]);
    const m = merge(big, box(0.5, [0.2, 0.1, 0]));
    expect(triCount(cullInterior(m))).toBe(triCount(big));
  });

  it("iç içe geçen kutular: gizli yüzler gider, kalan sağlam ve belirleyici", () => {
    const m = merge(box(1, [0, 0, 0]), box(1, [0.6, 0, 0]));
    const c = cullInterior(m);
    expect(triCount(c)).toBeLessThan(triCount(m));
    expect(checkMesh(paint(c, clay))).toEqual([]);
    expect(hashMesh(cullInterior(m))).toBe(hashMesh(c));
  });

  it("yüz yüze değen üst üste bloklar: temas yüzleri gider", () => {
    const m = merge(box(1, [0, 0, 0]), box(1, [0, 1, 0]));
    const c = cullInterior(m);
    const P = c.positions;
    let touching = 0;
    for (let t = 0; t < c.indices.length; t += 3) {
      const ys = [0, 1, 2].map((k) => P[c.indices[t + k]! * 3 + 1]!);
      if (ys.every((y) => Math.abs(y - 0.5) < 1e-6)) touching++;
    }
    expect(touching).toBe(0);
    expect(triCount(c)).toBeLessThan(triCount(m));
  });
});
