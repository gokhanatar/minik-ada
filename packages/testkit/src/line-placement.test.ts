import { DEFAULT_LIMITS, economyBalance, validatePlacement, type Command, type Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

/**
 * Dizi kipi (plan §13 madde 12, docs/16 §3.5): bir çizgi tek `core.batch` = tek geri al adımı;
 * içindeki tek parça geçersizse ya da bedel yetmezse hiçbiri yazılmaz (atomik).
 */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const FENCE = "deco.fence.picket_01";
const place = (x: number, z: number, yaw = 0): Command => ({ type: "island.placeObject", payload: { ref: FENCE, pos: [x, 0, z], yaw } });
const batch = (cmds: Command[]): Command => ({ type: "core.batch", payload: { commands: cmds } });
const objects = (s: Store) => s.getRoot().islands[0]!.objects.length;

/** Açık adadaki ilk `n` geçerli çit hücresi (satır satır, hücre ortası). */
function freeCells(s: Store, n: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let cz = -16; cz < 16 && out.length < n; cz++) {
    for (let cx = -16; cx < 16 && out.length < n; cx++) {
      const x = cx * 16 + 8;
      const z = cz * 16 + 8;
      const v = validatePlacement(s.getRoot(), content, { ref: FENCE, transform: { pos: [x, 0, z], yaw: 0, scale: [4, 4, 4] } });
      if (v.status === "VALID") out.push([x, z]);
    }
  }
  return out;
}

describe("dizi kipi: toplu yerleştirme atomik ve tek geri al", () => {
  it(`batchMax (${DEFAULT_LIMITS.batchMax}) parçalık çizgi tek işlemde konur; tek geri al hepsini ve bedeli geri verir`, () => {
    const s = newGameStore(content);
    fundStore(s);
    const wood0 = economyBalance(s.getRoot(), "res.raw.wood_01");
    const coin0 = economyBalance(s.getRoot(), "cur.soft.sikke_01");
    const undo0 = s.getRoot().undo.length;
    const cells = freeCells(s, DEFAULT_LIMITS.batchMax);
    expect(cells).toHaveLength(DEFAULT_LIMITS.batchMax);
    const r = s.dispatch(batch(cells.map(([x, z]) => place(x, z))));
    expect(r.ok, r.ok ? "" : `${r.code} ${r.reasons.join(",")}`).toBe(true);
    expect(objects(s)).toBe(DEFAULT_LIMITS.batchMax);
    expect(s.getRoot().undo.length).toBe(undo0 + 1);
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(wood0 - 2 * DEFAULT_LIMITS.batchMax);
    expect(s.dispatch({ type: "history.undo", payload: { stack: "island" } }).ok).toBe(true);
    expect(objects(s)).toBe(0);
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(wood0);
    expect(economyBalance(s.getRoot(), "cur.soft.sikke_01")).toBe(coin0);
  });

  it("sınırın bir fazlası reddedilir", () => {
    const s = newGameStore(content);
    fundStore(s, 2000);
    const cells = freeCells(s, DEFAULT_LIMITS.batchMax + 1);
    const r = s.dispatch(batch(cells.map(([x, z]) => place(x, z))));
    expect(r.ok === false && r.code).toBe("batch_too_large");
    expect(objects(s)).toBe(0);
  });

  it("çizgideki tek geçersiz parça bütün işlemi reddeder: durum ve cüzdan değişmez", () => {
    const s = newGameStore(content);
    fundStore(s);
    const cells = freeCells(s, 6);
    // Bir hücreye katı nesne (kuyu) koy; çizgi o hücreden geçsin.
    const [bx, bz] = cells[3]!;
    expect(s.dispatch({ type: "island.placeObject", payload: { ref: "deco.water.well_01", pos: [bx, 0, bz], yaw: 0 } }).ok).toBe(true);
    const before = s.getRoot();
    const r = s.dispatch(batch(cells.map(([x, z]) => place(x, z))));
    expect(r.ok).toBe(false);
    expect(s.getRoot()).toBe(before);
  });

  it("bedel yetmezse hiçbiri konmaz (denetleyici yalnızca karşılanabilen parçaları gönderir)", () => {
    const s = newGameStore(content);
    // Çit: 2 tahta + 4 Sikke; üç parçalık bedel var, dördüncüsü yok.
    for (const [id, n] of [["res.raw.wood_01", 6], ["cur.soft.sikke_01", 12]] as const) s.dispatch({ type: "economy.grant", payload: { id, n, reason: "test" } }, "system");
    const cells = freeCells(s, 4);
    const before = s.getRoot();
    expect(s.dispatch(batch(cells.map(([x, z]) => place(x, z)))).ok).toBe(false);
    expect(s.getRoot()).toBe(before);
    expect(s.dispatch(batch(cells.slice(0, 3).map(([x, z]) => place(x, z)))).ok).toBe(true);
    expect(objects(s)).toBe(3);
  });

  it("döndürme tek adım: island.moveObjects yaw ile; geri al eski yaw'ı verir", () => {
    const s = newGameStore(content);
    fundStore(s);
    const [x, z] = freeCells(s, 1)[0]!;
    const r = s.dispatch(place(x, z));
    expect(r.ok).toBe(true);
    const uid = s.getRoot().islands[0]!.objects[0]![0];
    expect(s.dispatch({ type: "island.moveObjects", payload: { moves: [[uid, x, 0, z, 90]] } }).ok).toBe(true);
    expect(s.getRoot().islands[0]!.objects[0]![5]).toBe(90);
    // Adımın katı olmayan yaw doğrulayıcıda reddedilir (snap zorunlu).
    expect(s.dispatch({ type: "island.moveObjects", payload: { moves: [[uid, x, 0, z, 45]] } }).ok).toBe(false);
    s.dispatch({ type: "history.undo", payload: { stack: "island" } });
    expect(s.getRoot().islands[0]!.objects[0]![5]).toBe(0);
  });
});
