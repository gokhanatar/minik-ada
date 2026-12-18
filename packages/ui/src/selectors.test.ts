import { AS_THRESHOLDS, createProfile, createRegistry, Store } from "@minik/core";
import { describe, expect, it } from "vitest";
import { costView, dotCount, familyHasNew, isProgressLocked, lockPercent, jarFill, lineCostView, selectGate, selectHistory, selectHud, selectNav, selectSettings, selectShelves, tutorialOn } from "./selectors";
import type { UiCatalog } from "./types";

// IDs come from the app's catalog; the test uses synthetic IDs.
const SOFT = "cur.soft.test_01";
const UNLOCK = "cur.unlock.test_01";
const PREMIUM = "cur.premium.test_01";
const WOOD = "res.raw.testwood_01";

const catalog: UiCatalog = {
  categories: [{ id: "plants", icon: "cat.plants", labelKey: "ui.icon.cat.plants" }],
  items: [{ ref: "deco.plant.test_01", nameKey: "item.deco.plant.test_01.name", category: "plants", tint: "#95D68F", cost: [{ id: WOOD, n: 2 }, { id: SOFT, n: 10 }] }],
  currencies: [
    { id: SOFT, role: "soft", icon: "sikke", labelKey: "ui.icon.cur.sikke", a11yKey: "a11y.hud.sikke" },
    { id: UNLOCK, role: "unlock", icon: "ilham", labelKey: "ui.icon.cur.ilham", a11yKey: "a11y.hud.ilham" },
    { id: PREMIUM, role: "premium", icon: "inci", labelKey: "ui.icon.cur.inci", a11yKey: "a11y.hud.inci" },
  ],
  materials: [{ id: WOOD, icon: "res.wood", nameKey: "item.res.raw.testwood_01.name", tint: "#D9B79A" }],
};

function store() {
  const root = createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 0, seed: 1, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
  return new Store(createRegistry(), root, { dev: true });
}

describe("seçiciler", () => {
  it("yeni oyuncu: HUD boş (öğretici açık), Kur ve Ben bile belirmemiş, geri al gizli", () => {
    const s = store();
    expect(tutorialOn(s.getRoot())).toBe(true);
    const hud = selectHud(s.getRoot(), catalog);
    expect(hud.showLevel).toBe(false);
    expect(hud.currencies.every((c) => !c.visible)).toBe(true);
    expect(hud.currencies.map((c) => c.entry.role)).toEqual(["soft", "unlock"]);
    expect(selectNav(s.getRoot())).toEqual({ build: false, me: false, book: false, world: false });
    expect(selectHistory(s.getState()).visible).toBe(false);
    expect(selectSettings(s.getRoot()).tier).toBe("easy");
  });

  it("öğretici bayrakları öğeleri tek tek açar; hud.all hepsini; eski kayıtta (tut.on yok) HUD tam", () => {
    const s = store();
    const open = (key: string) => s.dispatch({ type: "tutorial.flag", payload: { key, value: true } });
    open("hud.me");
    expect(selectNav(s.getRoot())).toMatchObject({ build: false, me: true });
    expect(selectGate(s.getRoot())).toEqual({ on: true, open: ["hud.me"] });
    s.dispatch({ type: "economy.grant", payload: { id: SOFT, n: 40, reason: "t" } });
    // Coins were earned but there is no indicator flag: hidden; appears with the flag.
    expect(selectHud(s.getRoot(), catalog).currencies.find((c) => c.entry.id === SOFT)?.visible).toBe(false);
    open("hud.coins");
    expect(selectHud(s.getRoot(), catalog).currencies.find((c) => c.entry.id === SOFT)?.visible).toBe(true);
    expect(selectHistory(s.getState()).visible).toBe(false);
    open("hud.undo");
    expect(selectHistory(s.getState()).visible).toBe(true);
    open("hud.all");
    expect(tutorialOn(s.getRoot())).toBe(false);
    expect(selectNav(s.getRoot())).toMatchObject({ build: true, me: true });
    const legacy = { ...store().getRoot() };
    legacy.player = { ...legacy.player, flags: {} };
    expect(selectNav(legacy)).toMatchObject({ build: true, me: true });
  });

  it("ilk kazançta gösterge belirir; geri al etiketi çekirdeğin labelKey'i", () => {
    const s = store();
    s.dispatch({ type: "tutorial.flag", payload: { key: "hud.all", value: true } });
    expect(s.dispatch({ type: "economy.grant", payload: { id: SOFT, n: 40, reason: "t" } }).ok).toBe(true);
    const hud = selectHud(s.getRoot(), catalog);
    expect(hud.currencies.find((c) => c.entry.id === SOFT)).toMatchObject({ amount: 40, visible: true });
    const h = selectHistory(s.getState());
    expect(h).toMatchObject({ visible: true, undoKey: "undo.economy.grant", undoCount: 1, redoCount: 0 });
    s.dispatch({ type: "history.undo", payload: { stack: "island" } });
    const h2 = selectHistory(s.getState());
    expect(h2).toMatchObject({ undoCount: 0, redoCount: 1, redoKey: "undo.economy.grant", visible: true });
    // Even if it drops to zero when spent, an indicator earned once stays.
    expect(selectHud(s.getRoot(), catalog).currencies.find((c) => c.entry.id === SOFT)?.visible).toBe(true);
  });

  it("AS ilerleme halkası eşikler arasında 0..1; Dünya AS 8'de", () => {
    const s = store();
    const root = s.getRoot();
    const isl = root.islands[0]!;
    const mid = Math.round((AS_THRESHOLDS[3]! + AS_THRESHOLDS[4]!) / 2);
    const r3 = { ...root, player: { ...root.player, flags: { "hud.all": true } }, islands: [{ ...isl, level: 3, cp: mid }] };
    const hud = selectHud(r3, catalog);
    expect(hud.showLevel).toBe(true);
    expect(hud.progress).toBeGreaterThan(0.4);
    expect(hud.progress).toBeLessThan(0.6);
    expect(selectNav({ ...root, islands: [{ ...isl, level: 7 }] }).world).toBe(false);
    expect(selectNav({ ...root, islands: [{ ...isl, level: 8 }] }).world).toBe(true);
    expect(selectNav({ ...root, player: { ...root.player, flags: { "hud.book": true } } }).book).toBe(true);
  });

  it("resimli maliyet: eldeki dolu, eksik soluk; yeterlilik", () => {
    const item = catalog.items[0]!;
    const poor = costView(item, { [WOOD]: 1, [SOFT]: 50 }, catalog);
    expect(poor.affordable).toBe(false);
    expect(poor.lines.map((l) => [l.icon, l.enough])).toEqual([["res.wood", false], ["sikke", true]]);
    expect(costView(item, { [WOOD]: 2, [SOFT]: 10 }, catalog).affordable).toBe(true);
  });

  it("dizi kipi bedel toplamı: birim bedel x konacak parça; yetmeyen satır işaretli", () => {
    const item = catalog.items[0]!;
    const unit = costView(item, {}, catalog).lines.map((l) => l.need);
    const five = lineCostView(item, 5, { [WOOD]: 100, [SOFT]: 1 }, catalog);
    expect(five.lines.map((l) => l.need)).toEqual(unit.map((n) => n * 5));
    expect(five.lines.map((l) => l.enough)).toEqual([true, false]);
    expect(lineCostView(item, 0, {}, catalog).affordable).toBe(true);
  });

  it("raflar envanterdeki idTable indekslerinden, yalnız katalogdakiler", () => {
    const s = store();
    const root = { ...s.getRoot(), idTable: ["deco.plant.test_01", "deco.unknown_01"], inventory: { ...s.getRoot().inventory, favorites: [0, 1], recent: [1, 0] } };
    expect(selectShelves(root, catalog)).toEqual({ favorites: ["deco.plant.test_01"], recent: ["deco.plant.test_01"] });
  });

  it("miktar: 1-5 nokta, üstü kavanoz", () => {
    expect(dotCount(3)).toBe(3);
    expect(dotCount(6)).toBeNull();
    expect(jarFill(0)).toBe(0);
    expect(jarFill(50)).toBe(1);
    expect(jarFill(60)).toBeCloseTo(0.6);
  });
  it("kilitli varyant: ilerleme yüzdesi tam sayı ve kilitliyken 100'e çıkmaz", () => {
    expect(lockPercent({ kind: "progress", have: 0, need: 200 })).toBe(0);
    expect(lockPercent({ kind: "progress", have: 50, need: 200 })).toBe(25);
    expect(lockPercent({ kind: "progress", have: 199, need: 200 })).toBe(99);
    expect(lockPercent({ kind: "progress", have: 999, need: 200 })).toBe(99);
    expect(lockPercent({ kind: "progress", have: 5, need: 0 })).toBe(0);
    expect(lockPercent({ kind: "as", n: 3 })).toBe(0);
    expect(lockPercent(null)).toBe(0);
  });

  it("kilitli varyant basınca balon açar; bina kilidi ve açık öğe açmaz", () => {
    expect(isProgressLocked({ phase: "locked", gate: { kind: "progress", have: 1, need: 9 } })).toBe(true);
    expect(isProgressLocked({ phase: "locked", gate: { kind: "as", n: 4 } })).toBe(false);
    expect(isProgressLocked({ phase: "ready", gate: null, isNew: true })).toBe(false);
    expect(isProgressLocked(null)).toBe(false);
  });

  it("aile karosu yeni noktası: yalnız görülmemiş açılmış seçenek varsa", () => {
    const item = (ref: string) => ({ ref, nameKey: ref, category: "decor", tint: "#fff", cost: [] });
    const flags = { statuses: { a: { phase: "ready", gate: null, isNew: true }, b: { phase: "ready", gate: null, isNew: false } }, favorites: new Set<string>(), owned: new Set<string>(), fresh: new Set<string>() } as const;
    expect(familyHasNew([item("a"), item("b")], flags)).toBe(true);
    expect(familyHasNew([item("b"), item("c")], flags)).toBe(false);
  });
});
