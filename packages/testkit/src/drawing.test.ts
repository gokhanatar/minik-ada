import { createProfile, createRegistry, drawing, Store, type ContentLookup } from "@minik/core";
import { describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/** Resim Tahtası komutları (docs/14 §3.8): editor yığını, ters komutlar, çöp kutusu, baskı. */

const box = (min: number[], size: number[]) => ({ min, size });
const BLOCK = "part.prim.block_01";
const DEFS: Record<string, Record<string, unknown>> = {
  [BLOCK]: {
    ver: 1,
    free: true,
    colorChannels: 1,
    defaultColors: [3],
    spatial: {
      footprint: { w: 1, d: 1 },
      visualBounds: box([-8, 0, -8], [16, 16, 16]),
      height: 16,
      placementRule: "free",
      layer: 2,
      overlapClass: "structure",
      cost: 1,
      collision: [box([-8, 0, -8], [16, 16, 16])],
      rotation: { step: 1, axes: "yaw" },
      scaleClass: "FREE",
      sockets: [],
    },
  },
};
const repo = loadRepoContent();
const content: ContentLookup = { get: <T>(id: string) => (DEFS[id] ?? repo.get(id)) as T | undefined, rule: <T>(name: string) => repo.rule<T>(name) };

function store(): Store {
  const root = createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1, seed: 9, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
  return new Store(createRegistry(), root, { dev: true, content });
}
const must = (r: ReturnType<Store["dispatch"]>) => {
  if (!r.ok) throw new Error(`${r.code} ${r.reasons.join(",")}`);
  return r;
};
const undo = (s: Store, stack = "editor") => s.dispatch({ type: "history.undo", payload: { stack } });
const redo = (s: Store, stack = "editor") => s.dispatch({ type: "history.redo", payload: { stack } });
const create = (s: Store) => {
  must(s.dispatch({ type: "drawing.create", payload: {} }));
  return s.getRoot().drawings[s.getRoot().drawings.length - 1]!.id;
};
const pixels = (s: Store, id: number) => drawing.decodeDrawing(s.getRoot().drawings.find((d) => d.id === id)!.data)!;
const stroke = (s: Store, id: number, extra: Record<string, unknown> = {}) =>
  s.dispatch({ type: "drawing.stroke", payload: { id, color: 12, size: 5, points: [[10, 10], [50, 10]], ...extra } });

describe("çizim komutları", () => {
  it("oluştur -> vuruş -> kova -> temizle; her adım editor yığınında geri alınır ve yinelenir", () => {
    const s = store();
    const id = create(s);
    const blank = s.getRoot().drawings[0]!.data;
    must(stroke(s, id));
    const afterStroke = s.getRoot().drawings[0]!.data;
    expect(pixels(s, id)[10 * 64 + 30]).toBe(12);
    must(s.dispatch({ type: "drawing.fill", payload: { id, x: 0, y: 40, color: 30 } }));
    expect(pixels(s, id)[63 * 64 + 63]).toBe(30);
    must(s.dispatch({ type: "drawing.clear", payload: { id } }));
    expect(s.getRoot().drawings[0]!.data).toBe(blank);
    expect(s.getRoot().undo.every((u) => u.stack === "editor")).toBe(true);
    must(undo(s));
    must(undo(s));
    expect(s.getRoot().drawings[0]!.data).toBe(afterStroke);
    must(redo(s));
    expect(pixels(s, id)[0]).toBe(30);
    must(undo(s));
    must(undo(s));
    expect(s.getRoot().drawings[0]!.data).toBe(blank);
    must(undo(s));
    expect(s.getRoot().drawings).toHaveLength(0);
    must(redo(s));
    expect(s.getRoot().drawings[0]!.id).toBe(id);
  });

  it("simetrili toplu vuruş ve damga; 16. renk reddedilir, ret iz bırakmaz", () => {
    const s = store();
    const id = create(s);
    must(stroke(s, id, { points: [[5, 5]], sym: 3, size: 3 }));
    const px = pixels(s, id);
    expect([px[5 * 64 + 5], px[5 * 64 + 58], px[58 * 64 + 5], px[58 * 64 + 58]]).toEqual([12, 12, 12, 12]);
    must(stroke(s, id, { points: [[32, 32]], stamp: { shape: 5, size: 2 }, color: 40 }));
    expect(pixels(s, id)[32 * 64 + 32]).toBe(40);
    for (let c = 0; c < 13; c++) must(stroke(s, id, { points: [[c * 4 + 2, 60]], size: 3, color: 100 + c }));
    const before = s.getState();
    const r = stroke(s, id, { points: [[40, 40]], color: 200 });
    expect(r.ok === false && r.code).toBe("too_many_colors");
    expect(s.getState()).toBe(before);
    expect(stroke(s, id, { points: [[64, 0]] }).ok).toBe(false);
  });

  it("drawing.save tahta sonucunu tek komutla yazar ve drawing.saved yayar; veri kanonikleşir", () => {
    const s = store();
    const id = create(s);
    const px = drawing.rasterStroke(drawing.blankPixels(), { color: 5, size: 9, points: [[20, 20], [40, 40]], sym: 1 });
    const data = drawing.encodeDrawing(px)!;
    const r = must(s.dispatch({ type: "drawing.save", payload: { id, data } }));
    expect(r.events.find((e) => e.type === "drawing.saved")?.data).toEqual({ drawing: id });
    expect(pixels(s, id)).toEqual(px);
    expect(s.dispatch({ type: "drawing.save", payload: { id, data: "bozuk" } }).ok).toBe(false);
    must(undo(s));
    expect(pixels(s, id)).toEqual(drawing.blankPixels());
    const again = must(s.dispatch({ type: "drawing.save", payload: { id } }));
    expect(again.events.some((e) => e.type === "drawing.saved")).toBe(true);
  });

  it("silme çöp kutusuna gider, geri getirilir; geri al tersini yapar", () => {
    const s = store();
    const id = create(s);
    must(stroke(s, id));
    const data = s.getRoot().drawings[0]!.data;
    must(s.dispatch({ type: "drawing.delete", payload: { id } }));
    expect(s.getRoot().drawings).toHaveLength(0);
    expect(s.getRoot().trash.map((t) => [t.uid, t.kind])).toEqual([[id, "drawing"]]);
    must(s.dispatch({ type: "drawing.untrash", payload: { id } }));
    expect(s.getRoot().drawings[0]!.data).toBe(data);
    expect(s.getRoot().trash).toHaveLength(0);
    must(undo(s));
    expect(s.getRoot().trash).toHaveLength(1);
    must(undo(s));
    expect(s.getRoot().drawings).toHaveLength(1);
    expect(s.getRoot().trash).toHaveLength(0);
  });

  it("baskı: yaratım parçasına, amblemine ve ada nesnesine; kullanılan çizim silinmez; geri al", () => {
    const s = store();
    fundStore(s);
    const id = create(s);
    must(s.dispatch({ type: "creation.create", payload: { maxParts: 40 } }));
    const c = s.getRoot().creations[0]!.id;
    must(s.dispatch({ type: "creation.addPart", payload: { creation: c, ref: BLOCK, pos: [64, 0, 64], yaw: 0 } }));
    must(s.dispatch({ type: "drawing.attach", payload: { drawing: id, target: { kind: "part", creation: c, pid: 1 } } }));
    expect(s.getRoot().creations[0]!.partExtra["1"]).toEqual({ drawingId: id });
    expect(s.getRoot().drawings[0]!.usedBy).toBe(1);
    must(s.dispatch({ type: "drawing.attach", payload: { drawing: id, target: { kind: "emblem", creation: c } } }));
    expect(s.getRoot().creations[0]!.emblemPaint).toBe(id);
    expect(s.getRoot().drawings[0]!.usedBy).toBe(2);
    must(s.dispatch({ type: "island.placeObject", payload: { ref: "deco.seat.bench_01", pos: [0, 0, 0], yaw: 0 } }));
    const uid = s.getRoot().islands[0]!.objects[0]![0];
    must(s.dispatch({ type: "drawing.attach", payload: { drawing: id, target: { kind: "object", uid } } }));
    expect(s.getRoot().islands[0]!.objectExtra[String(uid)]).toEqual({ print: id });
    const del = s.dispatch({ type: "drawing.delete", payload: { id } });
    expect(del.ok === false && del.code).toBe("in_use");

    must(undo(s));
    expect(s.getRoot().islands[0]!.objectExtra[String(uid)]).toBeUndefined();
    must(undo(s));
    expect(s.getRoot().creations[0]!.emblemPaint).toBeUndefined();
    expect(s.getRoot().drawings[0]!.usedBy).toBe(1);
    must(redo(s));
    expect(s.getRoot().creations[0]!.emblemPaint).toBe(id);
    must(s.dispatch({ type: "drawing.attach", payload: { drawing: null, target: { kind: "part", creation: c, pid: 1 } } }));
    expect(s.getRoot().creations[0]!.partExtra["1"]).toBeUndefined();
    must(undo(s));
    expect(s.getRoot().creations[0]!.partExtra["1"]).toEqual({ drawingId: id });
  });

  it("baskılı ada nesnesi çöp kutusundan baskısıyla döner", () => {
    const s = store();
    fundStore(s);
    const id = create(s);
    must(s.dispatch({ type: "island.placeObject", payload: { ref: "deco.seat.bench_01", pos: [0, 0, 0], yaw: 0 } }));
    const uid = s.getRoot().islands[0]!.objects[0]![0];
    must(s.dispatch({ type: "island.setPrint", payload: { uid, drawing: id } }));
    must(s.dispatch({ type: "island.removeObjects", payload: { uids: [uid], mode: "trash" } }));
    expect(s.getRoot().islands[0]!.objectExtra).toEqual({});
    must(s.dispatch({ type: "trash.restore", payload: { uid } }));
    expect(s.getRoot().islands[0]!.objectExtra[String(uid)]).toEqual({ print: id });
    must(undo(s, "island"));
    must(undo(s, "island"));
    expect(s.getRoot().islands[0]!.objectExtra[String(uid)]).toEqual({ print: id });
  });
});
