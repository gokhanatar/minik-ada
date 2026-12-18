import { AS_THRESHOLDS, createProfile, createRegistry, economyBalance, Store, type ContentLookup } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/** Buildings (docs/10, docs/11): build, upgrade, research gate, specialization, skins. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const SIKKE = "cur.soft.sikke_01";
const ILHAM = "cur.unlock.ilham_01";
const WOOD = "res.raw.wood_01";
const STONE = "res.raw.stone_01";
const PLANK = "res.proc.plank_01";
const HOUSE = "bld.home.house_01";
const GARDEN = "bld.nature.garden_01";
const LIBRARY = "bld.knowledge.library_01";

const grant = (s: Store, id: string, n: number) => {
  const r = s.dispatch({ type: "economy.grant", payload: { id, n, reason: "test" } }, "system");
  if (!r.ok) throw new Error(r.code);
};
let synthetic = 100_000;
/** CP to reach an AS in tests (instead of placement/discovery). */
const reachAs = (s: Store, as: number) => {
  const need = AS_THRESHOLDS[as]! - s.getRoot().islands[0]!.cp;
  if (need > 0) s.dispatch({ type: "progression.markUnique", payload: { defIx: synthetic++, cp: need } }, "debug");
  expect(s.getRoot().islands[0]!.level).toBeGreaterThanOrEqual(as);
};
const build = (s: Store, id: string, x: number, z: number, yaw = 0) => s.dispatch({ type: "building.build", payload: { id, pos: [x, 0, z], yaw } });
const upgrade = (s: Store, id: string, expectedLevel: number, spec?: string) =>
  s.dispatch({ type: "building.upgrade", payload: { id, expectedLevel, ...(spec ? { spec } : {}) } });
const state = (s: Store, id: string) => s.getRoot().buildings.find((b) => s.getRoot().idTable[b.defIx] === id);
const fund = (s: Store, n = 400) => {
  for (const id of [SIKKE, WOOD, STONE, PLANK, "res.raw.fiber_01", "res.raw.clay_01", "res.raw.metal_01", "res.proc.brick_01", "res.proc.cloth_01", "res.proc.glass_01", "res.raw.crystal_01"]) grant(s, id, n);
  grant(s, SIKKE, 20_000);
};

describe("bina kurma", () => {
  it("Ev bedelsiz kurulur: ada nesnesi + BuildingState, ilk kurulum CP verir, ikinci kopya reddedilir", () => {
    const s = newGameStore(content);
    const r = build(s, HOUSE, 0, 0);
    expect(r.ok).toBe(true);
    const root = s.getRoot();
    expect(root.islands[0]!.objects).toHaveLength(1);
    const obj = root.islands[0]!.objects[0]!;
    expect(root.idTable[obj[1]]).toBe(HOUSE);
    expect(state(s, HOUSE)).toEqual({ objectUid: obj[0], defIx: obj[1], level: 1 });
    expect(root.islands[0]!.cp).toBe(85);
    expect(root.undo).toHaveLength(0); // building cannot be undone (docs/46 §3.3)
    expect(root.inventory.effort?.total).toBe(5);
    const again = build(s, HOUSE, 80, 80);
    expect(again.ok === false && again.code).toBe("already_built");
  });

  it("AS kapısı ve bedel: Atölye AS 3 ister; malzeme ve Sikke düşer; yetmezse atomik ret", () => {
    const s = newGameStore(content);
    const locked = build(s, "bld.home.workshop_01", 80, 0);
    expect(locked.ok === false && locked.code).toBe("locked");
    reachAs(s, 3);
    const poor = s.getState();
    const r0 = build(s, "bld.home.workshop_01", 80, 0);
    expect(r0.ok === false && r0.code).toBe("insufficient");
    expect(s.getState()).toBe(poor);
    grant(s, SIKKE, 150);
    grant(s, WOOD, 8);
    grant(s, STONE, 6);
    expect(build(s, "bld.home.workshop_01", 80, 0).ok).toBe(true);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(0);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(0);
  });

  it("yerleşim doğrulayıcısı: çakışan veya ada dışındaki bina reddedilir", () => {
    const s = newGameStore(content);
    expect(build(s, HOUSE, 0, 0).ok).toBe(true);
    const hit = build(s, GARDEN, 16, 0);
    expect(hit.ok).toBe(false);
    if (!hit.ok) expect(["INTERSECTING", "OCCUPIED"]).toContain(hit.code);
    const out = build(s, GARDEN, 200, 0);
    expect(out.ok === false && out.code).toBe("OUTSIDE_ISLAND");
    expect(build(s, GARDEN, -80, 0).ok).toBe(true);
    expect(s.getRoot().buildings).toHaveLength(2);
  });
});

describe("bina yükseltme", () => {
  it("Ev L2: AS 2 kapısı, malzeme + Sikke, CP +100, expectedLevel çift dokunuşu keser", () => {
    const s = newGameStore(content);
    build(s, HOUSE, 0, 0);
    grant(s, SIKKE, 160);
    grant(s, WOOD, 10);
    grant(s, STONE, 6);
    const early = upgrade(s, HOUSE, 1);
    expect(early.ok === false && early.code).toBe("locked"); // AS 1 < 2
    expect(build(s, GARDEN, -80, 0).ok).toBe(true); // 85 + 85 = 170 CP < 174 (AS 2 threshold)
    expect(s.getRoot().islands[0]!.level).toBe(1);
    reachAs(s, 2);
    expect(s.getRoot().islands[0]!.cp).toBe(AS_THRESHOLDS[2]);
    expect(s.getRoot().islands[0]!.level).toBe(2);
    const undoLen = s.getRoot().undo.length;
    expect(upgrade(s, HOUSE, 1).ok).toBe(true);
    const root = s.getRoot();
    expect(state(s, HOUSE)!.level).toBe(2);
    expect(economyBalance(root, SIKKE)).toBe(0);
    expect(economyBalance(root, WOOD)).toBe(0);
    expect(economyBalance(root, STONE)).toBe(0);
    expect(root.islands[0]!.cp).toBe(AS_THRESHOLDS[2]! + 100);
    expect(root.islands[0]!.level).toBe(2);
    expect(root.undo).toHaveLength(undoLen); // an upgrade does not go onto the undo stack
    const twice = upgrade(s, HOUSE, 1);
    expect(twice.ok === false && twice.code).toBe("level_mismatch");
  });

  it("Ev L3: herhangi bir dalda II. kademe araştırma ister (dal serbest)", () => {
    const s = newGameStore(content);
    fund(s);
    build(s, HOUSE, 0, 0);
    reachAs(s, 9);
    expect(upgrade(s, HOUSE, 1).ok).toBe(true);
    const gated = upgrade(s, HOUSE, 2);
    expect(gated.ok === false && gated.code).toBe("locked");
    // Library L2 -> tier II; I and II in the Life branch.
    expect(build(s, LIBRARY, 0, -80).ok).toBe(true);
    expect(upgrade(s, LIBRARY, 1).ok).toBe(true);
    grant(s, ILHAM, 60);
    expect(s.dispatch({ type: "research.unlock", payload: { id: "research.yasam.bulusma_01" } }).ok).toBe(true);
    expect(upgrade(s, HOUSE, 2).ok === false).toBe(true); // tier I is not enough
    expect(s.dispatch({ type: "research.unlock", payload: { id: "research.yasam.istek_01" } }).ok).toBe(true);
    const plank = economyBalance(s.getRoot(), PLANK);
    expect(upgrade(s, HOUSE, 2).ok).toBe(true);
    expect(state(s, HOUSE)!.level).toBe(3);
    expect(economyBalance(s.getRoot(), PLANK)).toBe(plank - 6);
  });

  it("L4 uzmanlaşma: seçim zorunlu; değiştirme L4 Sikke / 2; aynı uzmanlık reddedilir; seviye korunur", () => {
    const s = newGameStore(content);
    fund(s);
    build(s, HOUSE, 0, 0);
    reachAs(s, 15);
    upgrade(s, HOUSE, 1);
    build(s, LIBRARY, 0, -80);
    upgrade(s, LIBRARY, 1);
    grant(s, ILHAM, 60);
    s.dispatch({ type: "research.unlock", payload: { id: "research.doga.cicek_01" } });
    s.dispatch({ type: "research.unlock", payload: { id: "research.doga.fener_01" } });
    expect(upgrade(s, HOUSE, 2).ok).toBe(true);
    const noSpec = upgrade(s, HOUSE, 3);
    expect(noSpec.ok === false && noSpec.code).toBe("spec_required");
    const bad = upgrade(s, HOUSE, 3, "castle");
    expect(bad.ok === false && bad.code).toBe("unknown_spec");
    expect(upgrade(s, HOUSE, 3, "garden_house").ok).toBe(true);
    expect(state(s, HOUSE)).toMatchObject({ level: 4, spec: "garden_house" });
    const same = s.dispatch({ type: "building.specialize", payload: { id: HOUSE, spec: "garden_house" } });
    expect(same.ok === false && same.code).toBe("same_spec");
    const coin = economyBalance(s.getRoot(), SIKKE);
    const undoLen = s.getRoot().undo.length;
    expect(s.dispatch({ type: "building.specialize", payload: { id: HOUSE, spec: "tower_house" } }).ok).toBe(true);
    expect(state(s, HOUSE)).toMatchObject({ level: 4, spec: "tower_house" });
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coin - 205);
    expect(s.getRoot().undo).toHaveLength(undoLen);
    const early = s.dispatch({ type: "building.specialize", payload: { id: LIBRARY, spec: "archive" } });
    expect(early.ok === false && early.code).toBe("level_low");
  });

  it("seviye uzayı yerleşimi etkileyecek biçimde değişirse yükseltmede yeniden doğrulanır", () => {
    // Fake content view where the L2 collision is twice as wide as L1.
    const def = content.get<{ levels: { spatial: { collision: { min: number[]; size: number[] }[] } }[] }>(HOUSE)!;
    const wide = structuredClone(def);
    wide.levels[1]!.spatial.collision = [{ min: [-63, 0, -31], size: [126, 48, 62] }];
    const view: ContentLookup = { get: <T>(id: string) => (id === HOUSE ? (wide as T) : content.get<T>(id)), rule: <T>(n: string) => content.rule<T>(n) };
    const root = createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
    const s = new Store(createRegistry(), root, { dev: true, content: view });
    fund(s);
    expect(build(s, HOUSE, 0, 0).ok).toBe(true);
    expect(s.dispatch({ type: "island.placeObject", payload: { ref: "deco.prop.crate_01", pos: [48, 0, 0], yaw: 0 } }).ok).toBe(true);
    reachAs(s, 2);
    const blocked = upgrade(s, HOUSE, 1);
    expect(blocked.ok === false && blocked.code).toBe("INTERSECTING");
    expect(state(s, HOUSE)!.level).toBe(1);
    const crate = s.getRoot().islands[0]!.objects.find((o) => s.getRoot().idTable[o[1]] === "deco.prop.crate_01")!;
    s.dispatch({ type: "island.removeObjects", payload: { uids: [crate[0]] } });
    expect(upgrade(s, HOUSE, 1).ok).toBe(true);
  });
});

describe("dış kaplama", () => {
  it("bilinmeyen kaplama ve açılmamış eylem reddedilir; uygulama geri alınır", () => {
    const def = content.get<{ skins?: string[]; levels: { unlocks: { kind: string; key?: string }[] }[] }>(HOUSE)!;
    const skinned = structuredClone(def);
    skinned.skins = ["item.skin.wood_01"];
    const view: ContentLookup = { get: <T>(id: string) => (id === HOUSE ? (skinned as T) : content.get<T>(id)), rule: <T>(n: string) => content.rule<T>(n) };
    const root = createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
    const s = new Store(createRegistry(), root, { dev: true, content: view });
    build(s, HOUSE, 0, 0);
    const unknown = s.dispatch({ type: "building.setSkin", payload: { id: HOUSE, skin: "item.skin.stone_01" } });
    expect(unknown.ok === false && unknown.code).toBe("unknown_skin");
    const locked = s.dispatch({ type: "building.setSkin", payload: { id: HOUSE, skin: "item.skin.wood_01" } });
    expect(locked.ok === false && locked.code).toBe("locked"); // requires Master's Hut L2
    skinned.levels[0]!.unlocks.push({ kind: "action", key: "skin_apply" });
    expect(s.dispatch({ type: "building.setSkin", payload: { id: HOUSE, skin: "item.skin.wood_01" } }).ok).toBe(true);
    const st = state(s, HOUSE)!;
    expect(s.getRoot().idTable[st.skin!]).toBe("item.skin.wood_01");
    expect(s.dispatch({ type: "history.undo", payload: { stack: "island" } }).ok).toBe(true);
    expect(state(s, HOUSE)!.skin).toBeUndefined();
    expect(s.dispatch({ type: "history.redo", payload: { stack: "island" } }).ok).toBe(true);
    expect(state(s, HOUSE)!.skin).toBe(st.skin);
  });
});

describe("bina içeriği", () => {
  it("1.0'ın 16 binası; her seviye bir eylem açar; L3/L5 araştırma kapılı; L4 iki uzmanlık", () => {
    const ids = content.withPrefix("bld");
    expect(ids).toHaveLength(16);
    for (const id of ids) {
      const b = content.get<{ levels: { level: number; geo: { recipe: string; params: { stage: number } }; unlocks: { kind: string }[]; requires?: unknown; needsSpec?: boolean }[]; specializations: unknown[] }>(id)!;
      expect(b.levels.map((l) => l.level), id).toEqual([1, 2, 3, 4, 5]);
      for (const [i, lv] of b.levels.entries()) {
        expect(lv.geo, id).toEqual({ recipe: id, params: { stage: i + 1 } });
        expect(lv.unlocks.some((u) => u.kind === "action"), `${id} L${i + 1}`).toBe(true);
      }
      expect(JSON.stringify(b.levels[0]!.requires ?? null)).not.toContain("research");
      expect(JSON.stringify(b.levels[2]!.requires)).toContain("research");
      expect(JSON.stringify(b.levels[4]!.requires)).toContain("research");
      expect(b.levels[3]!.needsSpec).toBe(true);
      expect(b.specializations).toHaveLength(2);
    }
  });

  it("her bina boş adada her 90 derecelik dönüşte kurulabilir (AS ve bedel karşılanınca)", () => {
    for (const id of content.withPrefix("bld")) {
      for (const yaw of [0, 90, 180, 270]) {
        const s = newGameStore(content);
        fund(s, 400);
        reachAs(s, 25);
        const r = build(s, id, 0, 0, yaw);
        expect(r.ok, `${id}@${yaw}: ${r.ok ? "" : r.code + " " + r.reasons.join(",")}`).toBe(true);
      }
    }
  });
});
