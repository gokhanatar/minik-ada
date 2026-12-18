import type { ContentDb } from "@minik/content";
import { AS_THRESHOLDS, createRegistry, economyBalance, market, Store } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "./content-fixture";

/** Market (docs/24 §3.10-3.11): inflation valve, cycle limit, traveling merchant, undo. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
}, 120_000);

const SIKKE = "cur.soft.sikke_01";
const INCI = "cur.premium.inci_01";
const WOOD = "res.raw.wood_01";
const FIBER = "res.raw.fiber_01";
const METAL = "res.raw.metal_01";
const PLANK = "res.proc.plank_01";
const MARKET = "bld.community.market_01";

const grant = (s: Store, id: string, n: number) => {
  const r = s.dispatch({ type: "economy.grant", payload: { id, n, reason: "test" } }, "system");
  if (!r.ok) throw new Error(r.code);
};
const reachAs = (s: Store, as: number) => {
  const need = AS_THRESHOLDS[as]! - s.getRoot().islands[0]!.cp;
  if (need > 0) s.dispatch({ type: "progression.markUnique", payload: { defIx: 300_000 + as, cp: need } }, "debug");
};
const effort = (s: Store, n: number) => {
  const r = s.dispatch({ type: "gather.effort", payload: { n, cat: "build" } }, "system");
  if (!r.ok) throw new Error(r.code);
};
const undo = (s: Store) => s.dispatch({ type: "history.undo", payload: { stack: "island" } });
const redo = (s: Store) => s.dispatch({ type: "history.redo", payload: { stack: "island" } });
const sell = (s: Store, id: string, n: number) => s.dispatch({ type: "market.sell", payload: { id, n } });
const buy = (s: Store, id: string, n = 1) => s.dispatch({ type: "market.buy", payload: { id, n } });
const code = (r: { ok: boolean; code?: string }) => (r.ok ? "ok" : r.code);

/** An island with Market L1 built (AS 13). If requested, the level is raised directly (the upgrade chain is in the building tests). */
function withMarket(level = 1): Store {
  const s = newGameStore(content);
  reachAs(s, 13);
  grant(s, SIKKE, 1700);
  grant(s, WOOD, 16);
  grant(s, FIBER, 12);
  const r = s.dispatch({ type: "building.build", payload: { id: MARKET, pos: [80, 0, 0], yaw: 0 } });
  if (!r.ok) throw new Error(r.code);
  if (level === 1) return s;
  const root = s.getRoot();
  const ix = root.idTable.indexOf(MARKET);
  const next: SaveRoot = { ...root, buildings: root.buildings.map((b) => (b.defIx === ix ? { ...b, level } : b)) };
  return new Store(createRegistry(), next, { dev: true, content });
}

describe("Pazar: satış (malzeme -> Sikke)", () => {
  it("Pazar yoksa satılamaz; L1 ham satar, işlenmiş için L3 gerekir", () => {
    const bare = newGameStore(content);
    grant(bare, WOOD, 5);
    expect(code(sell(bare, WOOD, 1))).toBe("no_market");
    const s = withMarket();
    grant(s, PLANK, 5);
    expect(code(sell(s, PLANK, 1))).toBe("market_level");
    const l3 = withMarket(3);
    grant(l3, PLANK, 5);
    expect(code(sell(l3, PLANK, 2))).toBe("ok");
  });

  it("kur ceil(v * g(AS) * 0,25); miktar sınırı yok; olay market.sold {id, n}", () => {
    const s = withMarket();
    grant(s, WOOD, 100);
    const unit = market.sellUnit(content, s.getRoot(), WOOD);
    // AS 13, wood v = 2: 2 * 1.2^12 * 0.25 = 4.458 -> 5.
    expect(unit).toBe(5);
    const before = economyBalance(s.getRoot(), SIKKE);
    const r = sell(s, WOOD, 100);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(before + 500);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(0);
    expect(r.events.find((e) => e.type === "market.sold")?.data).toMatchObject({ id: WOOD, n: 100 });
    // Selling grants no Effort Points (docs/24 §3.8).
    expect(r.events.some((e) => e.type === "economy.granted")).toBe(true);
  });

  it("İnci ve para birimleri satılamaz (İnci -> Sikke yok); elde olmayan reddedilir", () => {
    const s = withMarket();
    expect(s.dispatch({ type: "wallet.earnPearls", payload: { id: INCI, n: 10, reason: "test" } }, "system").ok).toBe(true);
    expect(code(sell(s, INCI, 1))).toBe("not_sellable");
    expect(code(sell(s, SIKKE, 1))).toBe("not_sellable");
    expect(code(sell(s, METAL, 1))).toBe("insufficient");
  });

  it("geri al: malzeme ve Sikke birebir döner; Sikke harcandıysa geri al durur", () => {
    const s = withMarket();
    grant(s, WOOD, 10);
    const before = s.getRoot();
    expect(sell(s, WOOD, 10).ok).toBe(true);
    expect(undo(s).ok).toBe(true);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(economyBalance(before, WOOD));
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(economyBalance(before, SIKKE));
    expect(redo(s).ok).toBe(true);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(0);
    // If the earned Coins are no longer there, undoing the sale stops; the stack is not corrupted.
    const root = s.getRoot();
    const six = String(root.idTable.indexOf(SIKKE));
    const broke = new Store(createRegistry(), { ...root, wallet: { ...root.wallet, currencies: { ...root.wallet.currencies, [six]: 0 } } }, { dev: true, content });
    const depth = broke.getRoot().undo.length;
    expect(code(undo(broke))).toBe("undo_blocked");
    expect(broke.getRoot().undo.length).toBe(depth);
  });
});

describe("Pazar: alım (Sikke -> malzeme, döngü başına sınır)", () => {
  it("malzeme alımı L3 'sipariş'; kur ceil(v * g(AS) * 2); makas 8 kata yakın", () => {
    const l1 = withMarket();
    grant(l1, SIKKE, 1000);
    expect(code(buy(l1, WOOD, 1))).toBe("market_level");
    const s = withMarket(3);
    grant(s, SIKKE, 5000);
    const unit = market.buyUnit(content, s.getRoot(), WOOD);
    expect(unit).toBe(36); // 2 * 8.916 * 2 = 35.66 -> 36
    expect(unit / market.sellUnit(content, s.getRoot(), WOOD)).toBeGreaterThan(7);
    const before = economyBalance(s.getRoot(), SIKKE);
    expect(buy(s, WOOD, 5).ok).toBe(true);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(5);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(before - 5 * unit);
  });

  it("raf: yaygın 20, nadir 6; döngü bitmeden fazlası yok; Emek Puanıyla yenilenir, birikmez", () => {
    const s = withMarket(3);
    grant(s, SIKKE, 50_000);
    expect(buy(s, WOOD, 20).ok).toBe(true);
    expect(code(buy(s, WOOD, 1))).toBe("shelf_empty");
    expect(buy(s, METAL, 6).ok).toBe(true);
    expect(code(buy(s, METAL, 1))).toBe("shelf_empty");
    // Play, not the clock: 149 EP is not enough, the 150th EP restocks the shelf (K15).
    const ep = s.getRoot().inventory.effort?.total ?? 0;
    const toNext = 150 - (ep % 150);
    effort(s, toNext - 1);
    expect(code(buy(s, WOOD, 1))).toBe("shelf_empty");
    effort(s, 1);
    const shelf = market.marketShelf(s.getRoot(), content);
    expect(shelf.find((r) => r.id === WOOD)?.left).toBe(20);
    // Unbought stock does not accumulate: even after two cycles the shelf is 20.
    effort(s, 300);
    expect(market.marketShelf(s.getRoot(), content).find((r) => r.id === WOOD)?.left).toBe(20);
  });

  it("depo tavanını aşan alım reddedilir; Sikke yetmezse reddedilir; ret iz bırakmaz", () => {
    const s = withMarket(3);
    grant(s, WOOD, 25); // Storehouse L0 cap is 30
    grant(s, SIKKE, 10_000);
    expect(code(buy(s, WOOD, 6))).toBe("storage_full");
    const poor = withMarket(3);
    const all = economyBalance(poor.getRoot(), SIKKE);
    if (all > 0) poor.dispatch({ type: "economy.spend", payload: { id: SIKKE, n: all, reason: "test" } }, "system");
    const st = poor.getState();
    expect(code(buy(poor, WOOD, 1))).toBe("insufficient");
    expect(poor.getState()).toBe(st);
  });

  it("geri al: Sikke ve raf hakkı döner; malzeme kullanıldıysa geri al durur", () => {
    const s = withMarket(3);
    grant(s, SIKKE, 5000);
    const sikke = economyBalance(s.getRoot(), SIKKE);
    expect(buy(s, WOOD, 20).ok).toBe(true);
    expect(undo(s).ok).toBe(true);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(sikke);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(0);
    expect(market.marketShelf(s.getRoot(), content).find((r) => r.id === WOOD)?.left).toBe(20);
    expect(redo(s).ok).toBe(true);
    expect(market.marketShelf(s.getRoot(), content).find((r) => r.id === WOOD)?.left).toBe(0);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(20);
    // If the bought material was used (no stock), undo stops.
    const root = s.getRoot();
    const wix = String(root.idTable.indexOf(WOOD));
    const used = new Store(createRegistry(), { ...root, inventory: { ...root.inventory, materials: { ...root.inventory.materials, [wix]: 3 } } }, { dev: true, content });
    expect(code(undo(used))).toBe("undo_blocked");
  });
});

describe("Pazar: dönen tüccar", () => {
  it("L2'de açılır; raf 3 ürün; aynı döngüde aynı raf; döngü değişince belirleyici yeni seçim", () => {
    expect(market.traderOffer(withMarket().getRoot(), content)).toEqual([]);
    const s = withMarket(2);
    const a = market.traderOffer(s.getRoot(), content);
    expect(a).toHaveLength(3);
    expect(new Set(a.map((t) => t.id)).size).toBe(3);
    expect(market.traderOffer(s.getRoot(), content)).toEqual(a);
    // Same seed and cycle -> same shelf (a separate copy).
    expect(market.traderOffer(withMarket(2).getRoot(), content)).toEqual(a);
    // Price r5(80 * g(AS) * 2.5): AS 13 -> 200 * 8.916 = 1783 -> 1785.
    expect(a[0]!.price).toBe(1785);
    const seen = new Set(a.map((t) => t.id).join(","));
    for (let i = 0; i < 6; i++) {
      effort(s, 150);
      seen.add(market.traderOffer(s.getRoot(), content).map((t) => t.id).join(","));
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("tüccardan alım tarifi verir, rafta 'satıldı' görünür, ikinci kez alınamaz; geri al tarifi ve Sikke'yi geri verir", () => {
    const s = withMarket(2);
    grant(s, SIKKE, 10_000);
    const item = market.traderOffer(s.getRoot(), content)[0]!;
    const sikke = economyBalance(s.getRoot(), SIKKE);
    const r = buy(s, item.id);
    expect(code(r)).toBe("ok");
    const ix = s.getRoot().idTable.indexOf(item.id);
    expect(s.getRoot().inventory.recipes).toContain(ix);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(sikke - item.price);
    expect(market.traderOffer(s.getRoot(), content).find((t) => t.id === item.id)?.sold).toBe(true);
    expect(code(buy(s, item.id))).toBe("sold_out");
    expect(undo(s).ok).toBe(true);
    expect(s.getRoot().inventory.recipes).not.toContain(ix);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(sikke);
    expect(market.traderOffer(s.getRoot(), content).find((t) => t.id === item.id)?.sold).toBe(false);
  });

  it("rafta olmayan ürün reddedilir; tüccar ürünü tek adet", () => {
    const s = withMarket(2);
    grant(s, SIKKE, 10_000);
    const offer = new Set(market.traderOffer(s.getRoot(), content).map((t) => t.id));
    const pool = market.marketRules(content).trader.pool;
    const off = pool.find((id) => !offer.has(id));
    if (off) expect(code(buy(s, off))).toBe("not_on_shelf");
    expect(code(buy(s, [...offer][0]!, 2))).toBe("bad_qty");
  });
});

describe("Pazar içerik kuralı", () => {
  it("rules/market.json: tüccar havuzundaki ve nadir listesindeki kimlikler içerikte var", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const json = JSON.parse(readFileSync(join(here, "..", "..", "content", "rules", "market.json"), "utf8")) as { trader: { pool: string[] }; rare: string[]; building: string };
    for (const id of [...json.trader.pool, ...json.rare, json.building]) expect(content.get(id), id).toBeDefined();
    expect(market.marketRules(content).cycleEp).toBe(150);
  });
});
