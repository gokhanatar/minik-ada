import type { FlatCreation, FlatPart } from "@minik/core";
import { defineRecipe, paletteUv, roundedBox, toneColor, uvToCell, type Recipe } from "@minik/geo";
import type { IslandObjectTuple } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { CreationBaker, paletteIndexCell, recolorMesh, restMesh } from "./bake";
import { applyMatrix, drawPlan, groupCreations, mulMatrix, trsMatrix, tupleMatrix } from "./instances";
import { BakeWorkerClient, createBakeHandler, type WorkerPort } from "./worker";

const cube: Recipe = defineRecipe({
  id: "part.test.cube_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["test"],
  params: { qx: { min: 1, max: 16, step: 1, default: 4 }, qy: { min: 1, max: 16, step: 1, default: 4 }, qz: { min: 1, max: 16, step: 1, default: 4 } },
  handles: {},
  build(g, p) {
    return g.stand(g.paint(roundedBox([p.qx / 4, p.qy / 4, p.qz / 4], 0.05, { detail: 2 }), g.color("coral", 2)), [0, 0, 0]);
  },
});
const recipes = { recipe: (id: string) => (id === cube.id ? cube : undefined) };

const part = (pos: [number, number, number], o: Partial<FlatPart> = {}): FlatPart => ({
  recipeId: cube.id,
  params: {},
  transform: { pos, yaw: 0, tilt: 0, scale: [4, 4, 4] },
  colors: [1],
  moving: false,
  placeholder: false,
  path: [1],
  ...o,
});

describe("yaratım pişirme", () => {
  const flat: FlatCreation = { pivot: [0, 0, 0], parts: [part([-8, 0, 0]), part([8, 0, 0]), part([0, 16, 0], { moving: true, path: [3] })] };

  it("statik parçalar tek mesh'te, ortak yüz ayıklanır; hareketli ayrı düğüm", () => {
    const baker = new CreationBaker(recipes);
    const b = baker.bake(flat, "k1");
    const single = baker.partMesh(flat.parts[0]!, 0).indices.length / 3;
    expect(b.moving).toHaveLength(1);
    expect(b.moving[0]!.pos[1]).toBeCloseTo(1);
    expect(b.tris.culled).toBeGreaterThan(0);
    expect(b.tris.lod0).toBeLessThan(single * 2);
    expect(b.tris.lod1).toBeGreaterThan(0);
    expect(b.tris.shadow).toBeLessThanOrEqual(24 * 12);
    expect(b.bounds.max[1]).toBeCloseTo(2, 1);
    expect(b.bounds.min[0]).toBeCloseTo(-1, 1);
    expect(restMesh(b).indices.length).toBe(b.lod0.indices.length + b.moving[0]!.mesh.indices.length);
  });

  it("belirleyici ve parça önbelleği paylaşılır", () => {
    const baker = new CreationBaker(recipes);
    const a = baker.bake(flat, "k");
    const misses = baker.partMisses;
    const b = baker.bake(flat, "k");
    expect(baker.partMisses).toBe(misses);
    expect(Array.from(b.lod0.positions)).toEqual(Array.from(a.lod0.positions));
  });

  it("eksen ölçeği reçete parametresi; reçetesiz parça yer tutucu kutu", () => {
    const baker = new CreationBaker(recipes);
    const wide = baker.bake({ pivot: [0, 0, 0], parts: [part([0, 0, 0], { transform: { pos: [0, 0, 0], yaw: 90, tilt: 0, scale: [8, 4, 4] } })] }, "w");
    expect(wide.bounds.max[2] - wide.bounds.min[2]).toBeCloseTo(2, 1);
    const ph = baker.bake({ pivot: [0, 0, 0], parts: [part([0, 0, 0], { recipeId: "yok" })] }, "p");
    expect(ph.tris.lod0).toBeGreaterThan(0);
  });

  it("renk kanalı palet hücresini taşır (indeks = ton*4 + değer-1)", () => {
    expect(paletteIndexCell(1)).toEqual(toneColor("coral", 2));
    expect(paletteIndexCell(46)).toEqual(toneColor("pebble", 3));
    const m = new CreationBaker(recipes).partMesh(part([0, 0, 0]), 0);
    const re = recolorMesh(m, [1], [9]);
    const cell = uvToCell(re.uvs[0]!, re.uvs[1]!);
    expect(cell).toEqual(toneColor("honey", 2));
    expect(paletteUv(toneColor("coral", 2))[0]).toBeCloseTo(m.uvs[0]!);
  });

  it("worker protokolü: istek -> yanıt, hata -> ret", async () => {
    const handle = createBakeHandler(recipes);
    const port: WorkerPort = {
      onmessage: null,
      postMessage(msg) {
        const { reply } = handle(msg as Parameters<typeof handle>[0]);
        queueMicrotask(() => port.onmessage?.({ data: reply }));
      },
    };
    const client = new BakeWorkerClient(port);
    const b = await client.bake("w1", flat, {});
    expect(b.key).toBe("w1");
    expect(b.moving).toHaveLength(1);
    client.dispose();
    await expect(client.bake("w2", flat, {})).rejects.toThrow();
  });
});

describe("yaratım örnekleme", () => {
  const t = (uid: number, ref: number, x: number, yaw = 0): IslandObjectTuple => [uid, ref, x, 0, 0, yaw, 0, 4, 4, 4, 0, 0, 0, 0];

  it("aynı yaratımın kopyaları tek grup; çizim = grup + hareketli düğüm", () => {
    const objs = [t(1, -5, 0), t(2, 3, 16), t(3, -5, 64), t(4, -7, 128), t(5, -5, 200)];
    const g = groupCreations(objs, new Set([5]));
    expect([...g.keys()]).toEqual([5, 7]);
    expect(g.get(5)!.map((x) => x[0])).toEqual([1, 3]);
    const plan = drawPlan(g, (id) => (id === 5 ? 1 : 0));
    expect(plan).toEqual({ groups: 2, instances: 3, staticDraws: 2, movingDraws: 1, drawCalls: 3 });
    expect(drawPlan(g, (id) => (id === 5 ? 0 : undefined)).drawCalls).toBe(1);
  });

  it("matris core yaw yönünü izler ve düğüm * kopya bileşir", () => {
    const m = new Float32Array(16);
    tupleMatrix(m, 0, t(1, -5, 32, 90));
    const p = applyMatrix(m, 0, [1, 0, 0]);
    // core: x' = x cos + z sin, z' = z cos - x sin -> (1,0,0) yaw 90 -> (0,0,-1)
    expect(p[0]).toBeCloseTo(2);
    expect(p[2]).toBeCloseTo(-1);
    const node = new Float32Array(16);
    trsMatrix(node, 0, [0, 1, 0], 0);
    const out = new Float32Array(16);
    mulMatrix(out, 0, node, 0, m, 0);
    expect(applyMatrix(out, 0, [0, 0, 0])).toEqual([2, 1, expect.closeTo(0) as unknown as number]);
  });
});
