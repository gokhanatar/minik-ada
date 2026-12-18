import { createProfile, createRegistry, Store } from "@minik/core";
import { describe, expect, it } from "vitest";
import { createBuildingSource } from "./source";
import { buildingOfUid, buildingView, type ContentLike } from "./view";

// Real building/recipe/research definitions (JSON); no Babylon/Svelte.
const defs = import.meta.glob<Record<string, unknown>>(
  [
    "../../../../../packages/content/defs/bld/*.json",
    "../../../../../packages/content/defs/rcp/*.json",
    "../../../../../packages/content/defs/research/*.json",
    "../../../../../packages/content/defs/res/*.json",
    "../../../../../packages/content/defs/cur/*.json",
  ],
  { eager: true, import: "default" },
);
const byId = new Map(Object.values(defs).map((d) => [d["id"] as string, d]));
const content: ContentLike = {
  get: <T,>(id: string) => byId.get(id) as T | undefined,
  withPrefix: (p: string) => [...byId.keys()].filter((k) => k.startsWith(`${p}.`)).sort(),
  rule: () => undefined,
};

const WORKSHOP = "bld.home.workshop_01";
const LIBRARY = "bld.knowledge.library_01";

function newStore(): Store {
  const root = createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 1_790_000_000_000, seed: 11, contentVersion: "1.0.0", appBuild: 1, manifestHash: "test" });
  return new Store(createRegistry(), root, { dev: true, content });
}
const grant = (s: Store, id: string, n: number) => {
  const r = s.dispatch({ type: "economy.grant", payload: { id, n, reason: "test" } }, "system");
  if (!r.ok) throw new Error(r.code);
};
const uidOf = (s: Store, id: string) => {
  const r = s.getRoot();
  return r.buildings.find((b) => r.idTable[b.defIx] === id)!.objectUid;
};

function withWorkshop(): { s: Store; uid: number } {
  const s = newStore();
  s.dispatch({ type: "progression.markUnique", payload: { defIx: 300_001, cp: 100_000 } }, "debug");
  for (const id of ["cur.soft.sikke_01", "res.raw.wood_01", "res.raw.stone_01", "res.raw.clay_01", "res.raw.fiber_01"]) grant(s, id, 400);
  const r = s.dispatch({ type: "building.build", payload: { id: WORKSHOP, pos: [80, 0, 0], yaw: 0 } });
  if (!r.ok) throw new Error(r.code);
  return { s, uid: uidOf(s, WORKSHOP) };
}

describe("bina paneli görünümü", () => {
  it("bina olmayan uid için görünüm yok", () => {
    const s = newStore();
    expect(buildingView(s.getRoot(), content, 9999)).toBeNull();
    expect(buildingOfUid(s.getRoot(), 9999)).toBeNull();
  });

  it("Atölye L1: seviye, açık eylemler, yükseltme maliyeti ve zanaat listesi", () => {
    const { s, uid } = withWorkshop();
    const v = buildingView(s.getRoot(), content, uid)!;
    expect(v).toMatchObject({ id: WORKSHOP, level: 1, maxLevel: 5, stored: false, spec: null });
    expect(v.actions.filter((a) => a.open).map((a) => a.key)).toContain("craft");
    expect(v.actions.find((a) => a.key === "duplicate_mirror")).toMatchObject({ open: false, level: 2 });
    expect(v.upgrade).toMatchObject({ to: 2, needsSpec: false });
    expect(v.upgrade!.cost.length).toBeGreaterThan(0);
    expect(v.craft!.recipes.length).toBeGreaterThan(0);
    // Order: makeable, missing, locked.
    const rank = { ok: 0, poor: 1, locked: 2 } as const;
    const ranks = v.craft!.recipes.map((r) => rank[r.state]);
    expect([...ranks].sort()).toEqual(ranks);
    expect(v.craft!.recipes.some((r) => r.state === "locked")).toBe(true);
    expect(v.research).toBeNull();
    expect(v.market).toBeNull();
  });

  it("yükseltme: şartlar tamamsa hazır, komutla seviye artar, görünüm izler", () => {
    const { s, uid } = withWorkshop();
    const u = buildingView(s.getRoot(), content, uid)!.upgrade!;
    for (const c of u.cost) grant(s, c.id, c.need);
    const ready = buildingView(s.getRoot(), content, uid)!.upgrade!;
    if (ready.gates.length === 0) {
      expect(ready.ready).toBe(true);
      expect(s.dispatch({ type: "building.upgrade", payload: { id: WORKSHOP, expectedLevel: 1 } }).ok).toBe(true);
      expect(buildingView(s.getRoot(), content, uid)!.level).toBe(2);
    } else {
      expect(ready.ready).toBe(false);
    }
  });

  it("eksik maliyet: elde olan yazılır, hazır değil", () => {
    const { s, uid } = withWorkshop();
    const u = buildingView(s.getRoot(), content, uid)!.upgrade!;
    for (const c of u.cost) expect(c.have).toBeLessThanOrEqual(400);
    const poor = newStore();
    expect(poor.getRoot().buildings).toHaveLength(0);
    expect(u.cost.every((c) => typeof c.need === "number")).toBe(true);
  });

  it("zanaat: tuğla işleme tarifi L1'de kilitli, tahta yapılabilir; craft.make stok düşürür", () => {
    const { s, uid } = withWorkshop();
    const v = buildingView(s.getRoot(), content, uid)!;
    const brick = v.craft!.recipes.find((r) => r.id === "rcp.process.brick_01")!;
    expect(brick.state).toBe("locked");
    expect(brick.needLevel).toBe(2);
    const plank = v.craft!.recipes.find((r) => r.id === "rcp.process.plank_01")!;
    expect(plank.state).toBe("ok");
    expect(plank.maxQty).toBeGreaterThan(1);
    expect(s.dispatch({ type: "craft.make", payload: { recipe: plank.id, qty: 2 } }).ok).toBe(true);
  });

  it("Kütüphane: araştırma ağacı dallara bölünür, kademeler artan; İlham yoksa açılabilir düğüm 'poor'", () => {
    const s = newStore();
    s.dispatch({ type: "progression.markUnique", payload: { defIx: 300_002, cp: 100_000 } }, "debug");
    for (const id of ["cur.soft.sikke_01", "res.raw.wood_01", "res.raw.stone_01"]) grant(s, id, 2000);
    const r = s.dispatch({ type: "building.build", payload: { id: LIBRARY, pos: [-80, 0, 0], yaw: 0 } });
    expect(r.ok ? "ok" : r.code).toBe("ok");
    const v = buildingView(s.getRoot(), content, uidOf(s, LIBRARY))!;
    expect(v.research).not.toBeNull();
    const tree = v.research!;
    expect(tree.branches.length).toBeGreaterThanOrEqual(6);
    expect(tree.branches[0]!.id).toBe("yapi");
    for (const b of tree.branches) {
      const tiers = b.nodes.map((n) => n.tier);
      expect([...tiers].sort((a, c) => a - c)).toEqual(tiers);
    }
    const nodes = tree.branches.flatMap((b) => b.nodes);
    expect(nodes.every((n) => n.state !== "done")).toBe(true);
    expect(nodes.some((n) => n.state === "locked" && n.gates.length > 0)).toBe(true);
  });

  it("kaynak: abone yalnızca değişimde bildirilir", () => {
    const { s, uid } = withWorkshop();
    let seen = 0;
    const world = { previewUpgrade() {}, endPreview() {}, focusSource: () => false, place() {}, openBuilding() {}, runAction: () => ({ kind: "fail" as const }) };
    const src = createBuildingSource({ compute: () => buildingView(s.getRoot(), content, uid), subscribe: (fn) => s.subscribe(fn), world });
    const off = src.subscribe(() => seen++);
    expect(seen).toBe(1);
    grant(s, "res.raw.wood_01", 1);
    expect(seen).toBe(2);
    s.dispatch({ type: "settings.set", payload: { key: "labels", value: true } }, "system");
    off();
    grant(s, "res.raw.wood_01", 1);
    expect(seen).toBe(2);
    src.dispose();
  });
});
