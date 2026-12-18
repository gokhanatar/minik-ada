import type { IslandObjectTuple } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { ChunkIndex, sameVisual, uidLookup } from "./chunk-index";
import { chunkOfU } from "./coords";

const obj = (uid: number, x: number, z: number, yaw = 0, ref = 0): IslandObjectTuple => [uid, ref, x, 0, z, yaw, 0, 4, 4, 4, 0, 0, 0, 0];

describe("kirli chunk farkı", () => {
  it("ilk tam kurulum yalnız dolu chunk'ları kirletir; aynı durum ikinci kez hiçbir şey kirletmez", () => {
    const ix = new ChunkIndex();
    const objs = [obj(1, 0, 0), obj(2, 10, 10), obj(3, -20, 0)];
    expect(ix.diffAll(objs)).toEqual(new Set([chunkOfU(0, 0), chunkOfU(-20, 0)]));
    expect(ix.diffAll(objs).size).toBe(0);
    // New records that are equal by value (after a load) do not dirty anything either.
    expect(ix.diffAll(objs.map((o) => [...o] as IslandObjectTuple)).size).toBe(0);
  });

  it("chunk sınırını geçen taşıma eski ve yeni chunk'ı kirletir, üyelik güncellenir", () => {
    const ix = new ChunkIndex();
    ix.diffAll([obj(1, 0, 0), obj(2, 140, 0)]);
    const a = chunkOfU(0, 0);
    const b = chunkOfU(140, 0);
    const dirty = ix.syncUids([obj(1, 130, 0), obj(2, 140, 0)], [1]);
    expect(dirty).toEqual(new Set([a, b]));
    expect(ix.members.has(a)).toBe(false);
    expect([...ix.members.get(b)!].sort()).toEqual([1, 2]);
  });

  it("chunk içi döndürme yalnız o chunk'ı kirletir; ilgisiz uid kirletmez", () => {
    const ix = new ChunkIndex();
    ix.diffAll([obj(1, 0, 0), obj(2, 200, 200)]);
    expect(ix.syncUids([obj(1, 0, 0, 90), obj(2, 200, 200)], [1])).toEqual(new Set([chunkOfU(0, 0)]));
    expect(ix.syncUids([obj(1, 0, 0, 90), obj(2, 200, 200)], [2]).size).toBe(0);
  });

  it("kaldırma eski chunk'ı kirletir; tam farkta da kaldırılan bulunur", () => {
    const ix = new ChunkIndex();
    ix.diffAll([obj(1, 0, 0), obj(2, 200, 200), obj(3, 210, 200)]);
    expect(ix.syncUids([obj(2, 200, 200), obj(3, 210, 200)], [1])).toEqual(new Set([chunkOfU(0, 0)]));
    expect(ix.recs.has(1)).toBe(false);
    expect(ix.diffAll([obj(2, 200, 200)])).toEqual(new Set([chunkOfU(200, 200)]));
    expect(ix.clear()).toEqual(new Set([chunkOfU(200, 200)]));
  });

  it("görsel imza: bayrak (alan 13) görüntüyü değiştirmez, renk değiştirir", () => {
    const a = obj(1, 0, 0);
    const flag: IslandObjectTuple = [...a];
    flag[13] = 5;
    const col: IslandObjectTuple = [...a];
    col[10] = 3;
    expect(sameVisual(a, flag)).toBe(true);
    expect(sameVisual(a, col)).toBe(false);
  });

  it("uid araması: sıralı dizide ikili arama, sırasız dizide harita", () => {
    const sorted = [obj(2, 0, 0), obj(5, 0, 0), obj(9, 0, 0)];
    expect(uidLookup(sorted)(5)).toBe(sorted[1]);
    expect(uidLookup(sorted)(4)).toBeUndefined();
    const unsorted = [obj(9, 0, 0), obj(2, 0, 0)];
    expect(uidLookup(unsorted)(2)).toBe(unsorted[1]);
  });
});
