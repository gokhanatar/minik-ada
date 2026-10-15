import { beforeAll, describe, expect, it } from "vitest";
import type { ContentDb } from "@minik/content";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

/** Kur kataloğu komutları (İP-08): yeniden renklendirme (geri alınır), favori ve son kullanılan. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

describe("kur kataloğu komutları", () => {
  it("island.setColor nesneyi boyar ve geri alınır", () => {
    const s = newGameStore(content);
    fundStore(s, 50);
    expect(s.dispatch({ type: "island.placeObject", payload: { ref: "deco.seat.bench_01", pos: [0, 0, 0], yaw: 0 } }).ok).toBe(true);
    const o = s.getRoot().islands[0]!.objects[0]!;
    const before = o[10];
    expect(s.dispatch({ type: "island.setColor", payload: { uid: o[0], slot: 0, color: 7 } }).ok).toBe(true);
    expect(s.getRoot().islands[0]!.objects[0]![10]).toBe(7);
    expect(s.dispatch({ type: "history.undo", payload: { stack: "island" } }).ok).toBe(true);
    expect(s.getRoot().islands[0]!.objects[0]![10]).toBe(before);
    expect(s.dispatch({ type: "island.setColor", payload: { uid: 999999, slot: 0, color: 1 } }).ok).toBe(false);
  });

  it("favori ekler/çıkarır, son kullanılan en yeni başta ve tekrarsız", () => {
    const s = newGameStore(content);
    const a = "deco.seat.bench_01";
    const b = "deco.water.well_01";
    expect(s.dispatch({ type: "inventory.toggleFavorite", payload: { ref: a } }).ok).toBe(true);
    const ix = s.getRoot().idTable.indexOf(a);
    expect(s.getRoot().inventory.favorites).toEqual([ix]);
    expect(s.dispatch({ type: "inventory.toggleFavorite", payload: { ref: a } }).ok).toBe(true);
    expect(s.getRoot().inventory.favorites).toEqual([]);
    s.dispatch({ type: "inventory.touchRecent", payload: { ref: a } });
    s.dispatch({ type: "inventory.touchRecent", payload: { ref: b } });
    s.dispatch({ type: "inventory.touchRecent", payload: { ref: a } });
    const root = s.getRoot();
    expect(root.inventory.recent.map((i) => root.idTable[i])).toEqual([a, b]);
    expect(root.inventory.seenNew).toHaveLength(2);
    expect(s.dispatch({ type: "inventory.touchRecent", payload: { ref: "deco.yok.yok_01" } }).ok).toBe(false);
  });
});
