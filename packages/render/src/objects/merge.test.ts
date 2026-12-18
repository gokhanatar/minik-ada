import { defineRecipe, type Mesh as GeoMesh } from "@minik/geo";
import { describe, expect, it } from "vitest";
import { xformOf } from "./coords";
import { flippedIndices, maskRanges, mergeItems } from "./merge";
import { VisualLibrary } from "./visual";

const tri: GeoMesh = {
  positions: new Float32Array([0, 0, 0, 0, 0, 1, 1, 0, 0]),
  normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]),
  uvs: new Float32Array([0.1, 0.1, 0.1, 0.1, 0.1, 0.1]),
  indices: new Uint32Array([0, 1, 2]),
  marks: [],
  bevelMin: Infinity,
};

describe("chunk birleştirme (saf)", () => {
  it("dönüşüm uygulanır, sarım sol ele çevrilir, aralıklar tutulur", () => {
    const m = mergeItems([
      { uid: 7, mesh: tri, xf: xformOf({ pos: [16, 0, 0], yaw: 90, scale: [4, 4, 4] }) },
      { uid: 9, mesh: tri, xf: xformOf({ pos: [0, 16, 0], yaw: 0, scale: [8, 8, 8] }) },
    ]);
    expect(m.tris).toBe(2);
    // Local (0,0,1) -> yaw 90 -> (1,0,0) + (1,0,0)
    expect(m.positions[3]).toBeCloseTo(2);
    expect(m.positions[5]).toBeCloseTo(0);
    // Second object: scale 2, y 1 m up
    expect(Array.from(m.positions.slice(9 + 6, 9 + 9)).map((v) => +v.toFixed(5))).toEqual([2, 1, 0]);
    expect(Array.from(m.indices)).toEqual([0, 2, 1, 3, 5, 4]);
    expect(m.ranges.get(7)).toEqual([0, 3]);
    expect(m.ranges.get(9)).toEqual([3, 3]);
    // The normal rotates with yaw; its length is preserved under uniform scale.
    expect(Math.hypot(m.normals[0]!, m.normals[1]!, m.normals[2]!)).toBeCloseTo(1);
  });

  it("tekdüze olmayan ölçekte normal ters-devrikle döner ve birimdir", () => {
    const slope: GeoMesh = { ...tri, normals: new Float32Array([0.6, 0.8, 0, 0.6, 0.8, 0, 0.6, 0.8, 0]) };
    const m = mergeItems([{ uid: 1, mesh: slope, xf: xformOf({ pos: [0, 0, 0], yaw: 0, scale: [8, 4, 4] }) }]);
    const n = [m.normals[0]!, m.normals[1]!, m.normals[2]!];
    expect(Math.hypot(n[0]!, n[1]!, n[2]!)).toBeCloseTo(1);
    expect(n[0]! / n[1]!).toBeCloseTo(0.6 / 2 / 0.8);
  });

  it("gizleme yalnız o nesnenin aralığını dejenere eder; özgün dizi korunur", () => {
    const m = mergeItems([
      { uid: 1, mesh: tri, xf: xformOf({ pos: [0, 0, 0], yaw: 0, scale: [4, 4, 4] }) },
      { uid: 2, mesh: tri, xf: xformOf({ pos: [32, 0, 0], yaw: 0, scale: [4, 4, 4] }) },
    ]);
    const masked = maskRanges(m.indices, m.ranges, [2]);
    expect(Array.from(masked)).toEqual([0, 2, 1, 3, 3, 3]);
    expect(Array.from(m.indices)).toEqual([0, 2, 1, 3, 5, 4]);
    expect(Array.from(flippedIndices(tri))).toEqual([0, 2, 1]);
    expect(flippedIndices(tri)).toBe(flippedIndices(tri));
  });
});

describe("görsel kütüphane önbelleği", () => {
  const recipe = defineRecipe({
    id: "deco.test.box_01",
    kitVer: 1,
    sizeClass: "small",
    params: { w: { min: 2, max: 8, step: 2, default: 4 } },
    build: (g, p) => g.paint(g.roundedBox([p.w / 16, 0.2, 0.2]), g.color("clay", 2)),
  });
  const content = (params?: Record<string, number>) => ({
    get: <T,>(id: string) => (id === "deco.test.box_01" ? ({ geo: { recipe: "deco.test.box_01", ...(params ? { params } : {}) } } as T) : undefined),
    rule: () => undefined,
  });
  const recipes = { recipe: (id: string) => (id === recipe.id ? recipe : undefined) };

  it("varsayılana çözülen parametreler aynı önbellek girdisini kullanır; ayrıntı ayrı girdi", () => {
    const a = new VisualLibrary(content(), recipes);
    const m0 = a.mesh("deco.test.box_01", 0);
    expect(a.mesh("deco.test.box_01", 0)).toBe(m0);
    expect(a.mesh("deco.test.box_01", 2)).not.toBe(m0);
    expect(a.cache.size).toBe(2);
    const b = new VisualLibrary(content({ w: 4 }), recipes);
    b.mesh("deco.test.box_01", 0);
    expect(a.cache.has("deco.test.box_01|w=4|0")).toBe(true);
    expect(b.cache.has("deco.test.box_01|w=4|0")).toBe(true);
  });

  it("reçetesi olmayan tanım yer tutucu kutu ile çizilir", () => {
    const lib = new VisualLibrary({ get: <T,>() => ({ geo: { recipe: "deco.none.x_01" }, spatial: { visualBounds: { min: [-8, 0, -8], size: [16, 32, 16] } } }) as T, rule: () => undefined }, recipes);
    const m = lib.mesh("deco.none.x_01", 0);
    expect(m.indices.length).toBeGreaterThan(0);
    let maxY = 0;
    for (let i = 1; i < m.positions.length; i += 3) maxY = Math.max(maxY, m.positions[i]!);
    expect(maxY).toBeCloseTo(2, 1);
  });
});
