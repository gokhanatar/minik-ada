import { AS_THRESHOLDS, economyBalance, researchTier, type Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "./content-fixture";

/** Library research (docs/65): Inspiration cost, tier <= Library, prerequisite, instant, cannot be undone. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const ILHAM = "cur.unlock.ilham_01";
const LIBRARY = "bld.knowledge.library_01";

const grant = (s: Store, id: string, n: number) => {
  const r = s.dispatch({ type: "economy.grant", payload: { id, n, reason: "test" } }, "system");
  if (!r.ok) throw new Error(r.code);
};
const reachAs = (s: Store, as: number) => {
  const need = AS_THRESHOLDS[as]! - s.getRoot().islands[0]!.cp;
  if (need > 0) s.dispatch({ type: "progression.markUnique", payload: { defIx: 400_000 + as, cp: need } }, "debug");
};
const unlock = (s: Store, id: string) => s.dispatch({ type: "research.unlock", payload: { id } });
const fund = (s: Store) => {
  for (const id of ["res.raw.wood_01", "res.raw.stone_01", "res.proc.plank_01", "res.raw.metal_01", "res.raw.fiber_01"]) grant(s, id, 200);
  grant(s, "cur.soft.sikke_01", 5000);
};

describe("araştırma", () => {
  it("Kütüphane yoksa araştırma yok; kademe en çok Kütüphane seviyesi", () => {
    const s = newGameStore(content);
    fund(s);
    grant(s, ILHAM, 100);
    reachAs(s, 9);
    const none = unlock(s, "research.yapi.kavisli_01");
    expect(none.ok === false && none.code).toBe("library_tier");
    expect(s.dispatch({ type: "building.build", payload: { id: LIBRARY, pos: [0, 0, 0], yaw: 0 } }).ok).toBe(true);
    expect(researchTier(s.getRoot(), content)).toBe(1);
    expect(unlock(s, "research.yapi.kavisli_01").ok).toBe(true);
    const t2 = unlock(s, "research.yapi.mekanik_01");
    expect(t2.ok === false && t2.code).toBe("library_tier");
    expect(s.dispatch({ type: "building.upgrade", payload: { id: LIBRARY, expectedLevel: 1 } }).ok).toBe(true);
    expect(unlock(s, "research.yapi.mekanik_01").ok).toBe(true);
  });

  it("İlham düşer, EP 3 yazılır, düğüm bir kez açılır; geri al yığınına girmez", () => {
    const s = newGameStore(content);
    fund(s);
    reachAs(s, 6);
    s.dispatch({ type: "building.build", payload: { id: LIBRARY, pos: [0, 0, 0], yaw: 0 } });
    const poor = unlock(s, "research.renk.desen_01");
    expect(poor.ok === false && poor.code).toBe("insufficient");
    grant(s, ILHAM, 30);
    const ep = s.getRoot().inventory.effort!.total;
    const undoLen = s.getRoot().undo.length;
    expect(unlock(s, "research.renk.desen_01").ok).toBe(true);
    expect(economyBalance(s.getRoot(), ILHAM)).toBe(10);
    expect(s.getRoot().inventory.effort!.total).toBe(ep + 3);
    expect(s.getRoot().research.done).toEqual([s.getRoot().idTable.indexOf("research.renk.desen_01")]);
    expect(s.getRoot().undo.length).toBe(undoLen);
    const again = unlock(s, "research.renk.desen_01");
    expect(again.ok === false && again.code).toBe("already_done");
  });

  it("ön koşul: aynı daldaki önceki omurga düğümü; yan düğüm de omurgaya bağlı", () => {
    const s = newGameStore(content);
    fund(s);
    grant(s, ILHAM, 160);
    reachAs(s, 9);
    s.dispatch({ type: "building.build", payload: { id: LIBRARY, pos: [0, 0, 0], yaw: 0 } });
    s.dispatch({ type: "building.upgrade", payload: { id: LIBRARY, expectedLevel: 1 } });
    const r = unlock(s, "research.yapi.sihirli_01");
    expect(r.ok === false && r.code).toBe("requires");
    expect(unlock(s, "research.editor.canlandirma_01").ok).toBe(true); // another branch does not satisfy the prerequisite
    expect(unlock(s, "research.yapi.sihirli_01").ok).toBe(false);
    expect(unlock(s, "research.yapi.kavisli_01").ok).toBe(true);
    expect(unlock(s, "research.yapi.sihirli_01").ok).toBe(true);
  });

  it("açılım: Doğa II fener düğümü Atölye L2'de fener tarifini açar", () => {
    const s = newGameStore(content);
    fund(s);
    grant(s, ILHAM, 60);
    reachAs(s, 9);
    s.dispatch({ type: "building.build", payload: { id: LIBRARY, pos: [0, 0, 0], yaw: 0 } });
    s.dispatch({ type: "building.upgrade", payload: { id: LIBRARY, expectedLevel: 1 } });
    s.dispatch({ type: "building.build", payload: { id: "bld.home.workshop_01", pos: [80, 0, 0], yaw: 0 } });
    expect(s.dispatch({ type: "building.upgrade", payload: { id: "bld.home.workshop_01", expectedLevel: 1 } }).ok).toBe(true);
    const locked = s.dispatch({ type: "craft.make", payload: { recipe: "rcp.workshop.lantern_01" } });
    expect(locked.ok === false && locked.code).toBe("locked");
    unlock(s, "research.doga.cicek_01");
    expect(unlock(s, "research.doga.fener_01").ok).toBe(true);
    expect(s.dispatch({ type: "craft.make", payload: { recipe: "rcp.workshop.lantern_01" } }).ok).toBe(true);
  });

  it("1.0 ağacı: 32 düğüm, 2.930 İlham; her dalda I–V omurga", () => {
    const ids = content.withPrefix("research");
    expect(ids).toHaveLength(32);
    let total = 0;
    for (const id of ids) total += content.get<{ cost: { inspire: number } }>(id)!.cost.inspire;
    expect(total).toBe(2930);
  });
});
