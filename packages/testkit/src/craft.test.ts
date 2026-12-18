import { AS_THRESHOLDS, economyBalance, type Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "./content-fixture";

/** Crafting (docs/22): instant at the station; processed materials; storage cap; undo. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const SIKKE = "cur.soft.sikke_01";
const WOOD = "res.raw.wood_01";
const STONE = "res.raw.stone_01";
const PLANK = "res.proc.plank_01";
const WORKSHOP = "bld.home.workshop_01";

const grant = (s: Store, id: string, n: number) => {
  const r = s.dispatch({ type: "economy.grant", payload: { id, n, reason: "test" } }, "system");
  if (!r.ok) throw new Error(r.code);
};
const reachAs = (s: Store, as: number) => {
  const need = AS_THRESHOLDS[as]! - s.getRoot().islands[0]!.cp;
  if (need > 0) s.dispatch({ type: "progression.markUnique", payload: { defIx: 200_000 + as, cp: need } }, "debug");
};
const craft = (s: Store, recipe: string, qty = 1) => s.dispatch({ type: "craft.make", payload: { recipe, qty } });
const undo = (s: Store) => s.dispatch({ type: "history.undo", payload: { stack: "island" } });

/** An island with Workshop L1 built. */
function withWorkshop(as = 3): Store {
  const s = newGameStore(content);
  reachAs(s, as);
  grant(s, SIKKE, 150);
  grant(s, WOOD, 8);
  grant(s, STONE, 6);
  const r = s.dispatch({ type: "building.build", payload: { id: WORKSHOP, pos: [80, 0, 0], yaw: 0 } });
  if (!r.ok) throw new Error(r.code);
  return s;
}

describe("zanaat", () => {
  it("zincir: 2 odun -> 1 tahta, toplu üretim tek işlem; EP birim başına 1", () => {
    const s = withWorkshop();
    grant(s, WOOD, 10);
    const ep = s.getRoot().inventory.effort!.total;
    expect(craft(s, "rcp.process.plank_01", 3).ok).toBe(true);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(4);
    expect(economyBalance(s.getRoot(), PLANK)).toBe(3);
    expect(s.getRoot().inventory.effort!.total).toBe(ep + 3);
    // Planks enter the next ring: the bench (3 planks) item recipe.
    expect(craft(s, "rcp.workshop.bench_01").ok).toBe(true);
    expect(economyBalance(s.getRoot(), PLANK)).toBe(0);
  });

  it("istasyon yoksa, seviyesi yetmezse veya girdi azsa reddedilir; ret iz bırakmaz", () => {
    const bare = newGameStore(content);
    grant(bare, WOOD, 10);
    const none = craft(bare, "rcp.process.plank_01");
    expect(none.ok === false && none.code).toBe("no_station");
    const s = withWorkshop();
    const lvl = craft(s, "rcp.process.brick_01");
    expect(lvl.ok === false && lvl.code).toBe("station_level");
    const before = s.getState();
    const poor = craft(s, "rcp.process.plank_01");
    expect(poor.ok === false && poor.code).toBe("insufficient");
    expect(s.getState()).toBe(before);
    const catalog = craft(s, "rcp.deco.bench_01");
    expect(catalog.ok === false && catalog.code).toBe("not_station_recipe");
  });

  it("açılma koşulu: AS kapılı tarif (çit, AS 5)", () => {
    const s = withWorkshop();
    grant(s, PLANK, 5);
    grant(s, WOOD, 5);
    const early = craft(s, "rcp.workshop.fence_01");
    expect(early.ok === false && early.code).toBe("locked");
    reachAs(s, 5);
    expect(craft(s, "rcp.workshop.fence_01").ok).toBe(true);
  });

  it("depo tavanı: çıktı tavana sığmıyorsa üretim başlamaz; sığan miktar üretilir", () => {
    const s = withWorkshop();
    grant(s, WOOD, 20);
    grant(s, PLANK, 14); // No Storehouse: processed cap is 15
    const full = craft(s, "rcp.process.plank_01", 2);
    expect(full.ok === false && full.code).toBe("storage_full");
    expect(craft(s, "rcp.process.plank_01", 1).ok).toBe(true);
    expect(economyBalance(s.getRoot(), PLANK)).toBe(15);
    const capped = craft(s, "rcp.process.plank_01", 1);
    expect(capped.ok === false && capped.code).toBe("storage_full");
  });

  it("Depo seviyesi tavanı büyütür (Resource.caps[depo seviyesi])", () => {
    const s = withWorkshop(4);
    grant(s, SIKKE, 200);
    grant(s, WOOD, 10);
    grant(s, STONE, 6);
    expect(s.dispatch({ type: "building.build", payload: { id: "bld.home.storage_01", pos: [80, 0, -80], yaw: 0 } }).ok).toBe(true);
    grant(s, WOOD, 40);
    grant(s, PLANK, 15);
    expect(craft(s, "rcp.process.plank_01", 15).ok).toBe(true); // L1: 30
    expect(economyBalance(s.getRoot(), PLANK)).toBe(30);
  });

  it("geri al: girdiler döner, çıktı ve EP geri alınır; çıktı harcanmışsa geri al durur", () => {
    const s = withWorkshop();
    grant(s, WOOD, 10);
    const ep = s.getRoot().inventory.effort!.total;
    craft(s, "rcp.process.plank_01", 2);
    expect(undo(s).ok).toBe(true);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(10);
    expect(economyBalance(s.getRoot(), PLANK)).toBe(0);
    expect(s.getRoot().inventory.effort!.total).toBe(ep);
    expect(s.dispatch({ type: "history.redo", payload: { stack: "island" } }).ok).toBe(true);
    expect(economyBalance(s.getRoot(), PLANK)).toBe(2);
    // Spend the output (the system spend is a separate operation), then try to undo the old production.
    s.dispatch({ type: "economy.spend", payload: { id: PLANK, n: 2, reason: "test" } }, "replay");
    const blocked = undo(s);
    expect(blocked.ok === false && blocked.code).toBe("undo_blocked");
    expect(economyBalance(s.getRoot(), WOOD)).toBe(6);
  });

  it("eşya tarifi ilk üretimde öğrenilir ve bir hazır kopya verir; geri al kopyayı alır, tarif öğrenilmiş kalır", () => {
    const s = withWorkshop();
    grant(s, "res.proc.plank_01", 3);
    expect(craft(s, "rcp.workshop.bench_01").ok).toBe(true);
    const root = s.getRoot();
    const rIx = root.idTable.indexOf("rcp.workshop.bench_01");
    const oIx = root.idTable.indexOf("deco.seat.bench_01");
    expect(root.inventory.recipes).toContain(rIx);
    expect(root.inventory.copies?.[String(oIx)]).toBe(1);
    const bad = craft(s, "rcp.workshop.bench_01", 2);
    expect(bad.ok === false && bad.code).toBe("bad_qty");
    expect(undo(s).ok).toBe(true);
    expect(s.getRoot().inventory.copies?.[String(oIx)]).toBeUndefined();
    expect(s.getRoot().inventory.recipes).toContain(rIx);
    expect(economyBalance(s.getRoot(), PLANK)).toBe(3);
  });
});
