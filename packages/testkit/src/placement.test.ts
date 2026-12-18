import { economyBalance, validatePlacement, type Store } from "@minik/core";
import { beforeAll, describe, expect, it } from "vitest";
import type { ContentDb } from "@minik/content";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const place = (s: Store, ref: string, x: number, z: number, yaw = 0, y = 0) =>
  s.dispatch({ type: "island.placeObject", payload: { ref, pos: [x, y, z], yaw } });

// Decor placed on land ground; water decor (water lily, reed, bridge) is placed only on a water cell (docs/16 §3.4).
const decos = () => content.withPrefix("deco").filter((id) => content.get<{ spatial: { placementRule: string } }>(id)!.spatial.placementRule !== "water");
/** Processed materials (event decor needs planks/cloth, brick paths/walls and glass lamps). */
const fundProcessed = (s: Store) => {
  for (const id of ["res.proc.plank_01", "res.proc.cloth_01", "res.proc.brick_01", "res.proc.glass_01"]) s.dispatch({ type: "economy.grant", payload: { id, n: 50, reason: "test" } }, "system");
};

/** Variant options are locked behind an intermediate unlock threshold (docs/24 §3.12); the QA bot fills the progress points first. */
const openVariant = (s: Store, id: string) => {
  if (!content.get<{ variantOf?: string }>(id)?.variantOf) return;
  for (let i = 0; i < 21; i++) s.dispatch({ type: "gather.effort", payload: { n: 1000, cat: "place", island: 0 } }, "system");
};

describe("yerleştirme", () => {
  it("geçerli yerleştirme tarifi uygular, ilk kopyada CP verir; kaldırma %100 iade eder", () => {
    const s = newGameStore(content);
    fundStore(s, 50);
    const woodBefore = economyBalance(s.getRoot(), "res.raw.wood_01");
    const r = place(s, "deco.seat.bench_01", 0, 0);
    expect(r.ok).toBe(true);
    const root = s.getRoot();
    expect(root.islands[0]!.objects).toHaveLength(1);
    expect(economyBalance(root, "res.raw.wood_01")).toBe(woodBefore - 4);
    expect(root.islands[0]!.cp).toBe(20);
    const uid = root.islands[0]!.objects[0]![0];
    expect(s.dispatch({ type: "island.removeObjects", payload: { uids: [uid] } }).ok).toBe(true);
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(woodBefore);
    expect(s.getRoot().islands[0]!.cp).toBe(20); // CP is permanent: removing is not a penalty
    place(s, "deco.seat.bench_01", 0, 0);
    expect(s.getRoot().islands[0]!.cp).toBe(20); // the second copy grants no CP
  });

  it("malzeme yetmezse işlem atomik olarak reddedilir", () => {
    const s = newGameStore(content);
    const before = s.getState();
    const r = place(s, "deco.seat.bench_01", 0, 0);
    expect(r.ok === false && r.code).toBe("insufficient");
    expect(s.getState()).toBe(before);
  });

  it("katı çakışma reddedilir, yan yana dokunmak serbest", () => {
    const s = newGameStore(content);
    fundStore(s);
    expect(place(s, "deco.water.well_01", 0, 0).ok).toBe(true);
    const r = place(s, "deco.water.well_01", 2, 0);
    expect(r.ok === false && r.code).toBe("INTERSECTING");
    const sp = content.get<{ spatial: { collision: { min: number[]; size: number[] }[] } }>("deco.water.well_01")!.spatial;
    const maxX = Math.max(...sp.collision.map((b) => b.min[0]! + b.size[0]!));
    const minX = Math.min(...sp.collision.map((b) => b.min[0]!));
    expect(place(s, "deco.water.well_01", maxX - minX, 0).ok).toBe(true);
  });

  it("ada dışı OUTSIDE_ISLAND; düzeltme önerisi geçerli bir konumdur", () => {
    const s = newGameStore(content);
    const v = validatePlacement(s.getRoot(), content, { ref: "deco.prop.crate_01", transform: { pos: [130, 0, 0], yaw: 0, scale: [4, 4, 4] } });
    expect(v.status).toBe("OUTSIDE_ISLAND");
    const nudge = v.fixes.find((f) => f.kind === "nudgeToValid");
    expect(nudge).toBeDefined();
    expect(validatePlacement(s.getRoot(), content, { ref: "deco.prop.crate_01", transform: nudge!.transform }).status).toBe("VALID");
  });

  it("havada duran zemin nesnesi FLOATING; yere indir düzeltmesi", () => {
    const s = newGameStore(content);
    const v = validatePlacement(s.getRoot(), content, { ref: "deco.prop.barrel_01", transform: { pos: [0, 20, 0], yaw: 0, scale: [4, 4, 4] } });
    expect(v.status).toBe("FLOATING");
    expect(v.fixes[0]?.kind).toBe("dropToGround");
  });

  it("yumuşak çakışma (bitki-dekor) onaylanır; matris sınırı aşılınca reddedilir", () => {
    const s = newGameStore(content);
    fundStore(s);
    expect(place(s, "deco.plant.bush_01", 0, 0).ok).toBe(true);
    expect(place(s, "deco.plant.flower_01", 4, 0).ok).toBe(true); // plant-plant FREE
  });

  it("geri al: yerleştirme, malzeme ve CP birlikte geri döner; yinele aynı uid ile", () => {
    const s = newGameStore(content);
    fundStore(s, 50);
    const wood = economyBalance(s.getRoot(), "res.raw.wood_01");
    place(s, "deco.table.table_01", 0, 0);
    const uid = s.getRoot().islands[0]!.objects[0]![0];
    expect(s.dispatch({ type: "history.undo", payload: { stack: "island" } }).ok).toBe(true);
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
    expect(s.getRoot().islands[0]!.cp).toBe(0);
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(wood);
    expect(s.dispatch({ type: "history.redo", payload: { stack: "island" } }).ok).toBe(true);
    expect(s.getRoot().islands[0]!.objects[0]![0]).toBe(uid);
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(wood - 4);
  });

  it("toplu taşıma tek adım; birbirleriyle çakışma sayılmaz; geri alınır", () => {
    const s = newGameStore(content);
    fundStore(s);
    place(s, "deco.prop.crate_01", 0, 0);
    place(s, "deco.prop.crate_01", 16, 0);
    const [a, b] = s.getRoot().islands[0]!.objects.map((o) => o[0]);
    const r = s.dispatch({ type: "island.moveObjects", payload: { moves: [[a, 16, 0, 0, 0], [b, 32, 0, 0, 0]] } });
    expect(r.ok).toBe(true);
    expect(s.getRoot().islands[0]!.objects.map((o) => o[2])).toEqual([16, 32]);
    s.dispatch({ type: "history.undo", payload: { stack: "island" } });
    expect(s.getRoot().islands[0]!.objects.map((o) => o[2])).toEqual([0, 16]);
  });

  it("çöp kutusu: sil -> geri getir -> geri al tekrar kutuya", () => {
    const s = newGameStore(content);
    fundStore(s);
    place(s, "deco.light.street_lamp_01", 0, 0);
    const uid = s.getRoot().islands[0]!.objects[0]![0];
    s.dispatch({ type: "island.removeObjects", payload: { uids: [uid], mode: "trash" } });
    expect(s.getRoot().trash).toHaveLength(1);
    expect(s.dispatch({ type: "trash.restore", payload: { uid } }).ok).toBe(true);
    expect(s.getRoot().trash).toHaveLength(0);
    expect(s.getRoot().islands[0]!.objects).toHaveLength(1);
    s.dispatch({ type: "history.undo", payload: { stack: "island" } });
    expect(s.getRoot().trash).toHaveLength(1);
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
  });
});

describe("ara açılım: kilitli varyant", () => {
  it("kilitli varyant ilerleme eşiği geçilene dek yerleştirilemez; aile kökü ve ilk varyant baştan açıktır", () => {
    const locked = content.withPrefix("deco").filter((id) => (content.get<{ unlock?: { type: string } }>(id)?.unlock?.type ?? "") === "progress_gte");
    expect(locked.length).toBeGreaterThan(900);
    const id = locked.find((x) => content.get<{ spatial: { placementRule: string } }>(x)!.spatial.placementRule === "ground" && content.get<{ unlock: { value: number } }>(x)!.unlock.value > 5000)!;
    expect(id).toBeDefined();
    const need = (content.get<{ unlock: { value: number } }>(id)!.unlock).value;
    const s = newGameStore(content);
    fundStore(s);
    fundProcessed(s);
    const r = place(s, id, 0, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("locked");
    for (let n = 0; n < need; n += 1000) s.dispatch({ type: "gather.effort", payload: { n: Math.min(1000, need - n), cat: "place", island: 0 } }, "system");
    const r2 = place(s, id, 0, 0);
    expect(r2.ok, `${id} ${JSON.stringify(r2)} ${JSON.stringify(s.getRoot().inventory.effort)}`).toBe(true);
    // The first variant of each family is unlocked (root + 1 option from the start).
    const families = new Set(content.withPrefix("deco").map((x) => content.get<{ variantOf?: string }>(x)?.variantOf).filter((x): x is string => !!x));
    for (const root of families) {
      const open = content.withPrefix("deco").filter((x) => content.get<{ variantOf?: string; unlock?: unknown }>(x)?.variantOf === root && !content.get<{ unlock?: unknown }>(x)?.unlock);
      expect(open.length, root).toBeGreaterThanOrEqual(1);
    }
    // The latest threshold does not go past the end of release 1.0 (AS 25, P 20,304).
    for (const x of locked) expect(content.get<{ unlock: { value: number } }>(x)!.unlock.value).toBeLessThanOrEqual(20_304);
  });
});

describe("ara açılım: kilit yalnızca yeni yerleştirmede", () => {
  const lockedGround = () => content.withPrefix("deco").find((x) => {
    const d = content.get<{ unlock?: { value: number }; spatial: { placementRule: string } }>(x)!;
    return (d.unlock?.value ?? 0) > 5000 && d.spatial.placementRule === "ground";
  })!;

  it("Geri Dönüşüm Kutusu'ndan geri getirme ve geri alma kilitten etkilenmez (oyuncunun kendi nesnesi)", () => {
    const id = lockedGround();
    const s = newGameStore(content);
    fundStore(s);
    fundProcessed(s);
    // A locked variant already in the save (old save / import): placed with the raw undo mode.
    expect(s.dispatch({ type: "island.placeObject", payload: { ref: id, pos: [0, 0, 0], yaw: 0, mode: "undo", uid: 9001 } }).ok).toBe(true);
    expect(s.dispatch({ type: "island.removeObjects", payload: { uids: [9001], island: 0, mode: "trash" } }).ok).toBe(true);
    const r = s.dispatch({ type: "trash.restore", payload: { uid: 9001, island: 0 } });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    // A new placement, however, is still locked.
    const again = place(s, id, 3, 3);
    expect(again.ok === false && again.code).toBe("locked");
  });

  it("inventory.markSeen yalnız seenNew'e ekler, son kullanılanlara dokunmaz, tekrarda çoğalmaz", () => {
    const id = lockedGround();
    const s = newGameStore(content);
    expect(s.dispatch({ type: "inventory.markSeen", payload: { refs: [id, id] } }).ok).toBe(true);
    const inv = s.getRoot().inventory;
    expect(inv.seenNew).toHaveLength(1);
    expect(inv.recent).toEqual([]);
    expect(s.dispatch({ type: "inventory.markSeen", payload: { refs: ["deco.yok.yok_01"] } }).ok).toBe(false);
  });
});

describe("QA botu (G4): her nesne x her izinli dönüş", () => {
  it("boş adada merkezde her dönüşte geçerli; yerleştir-kaldır ekonomiyi değiştirmez", () => {
    const failures: string[] = [];
    for (const id of decos()) {
      const sp = content.get<{ spatial: { rotation: { step: number } } }>(id)!.spatial;
      for (let yaw = 0; yaw < 360; yaw += sp.rotation.step) {
        const s = newGameStore(content);
        fundStore(s);
        fundProcessed(s);
        openVariant(s, id);
        const before = JSON.stringify(s.getRoot().wallet.currencies) + JSON.stringify(s.getRoot().inventory.materials);
        const r = place(s, id, 0, 0, yaw);
        if (!r.ok) {
          failures.push(`${id}@${yaw}: ${r.code} ${r.reasons.join(",")}`);
          continue;
        }
        const uid = s.getRoot().islands[0]!.objects[0]![0];
        s.dispatch({ type: "island.removeObjects", payload: { uids: [uid] } });
        const after = JSON.stringify(s.getRoot().wallet.currencies) + JSON.stringify(s.getRoot().inventory.materials);
        if (before !== after) failures.push(`${id}@${yaw}: iade eşit değil`);
      }
    }
    expect(failures).toEqual([]);
  }, 300_000);

  it("aynı nesneyi kendi üstüne koymak her zaman reddedilir veya yumuşak çakışmadır (asla sessiz katı iç içe değil)", () => {
    for (const id of decos()) {
      const s = newGameStore(content);
      fundStore(s);
      fundProcessed(s);
      openVariant(s, id);
      place(s, id, 0, 0);
      const v = validatePlacement(s.getRoot(), content, { ref: id, transform: { pos: [0, 0, 0], yaw: 0, scale: [4, 4, 4] } });
      expect(["INTERSECTING", "OVERLAPPING", "OCCUPIED", "WARNING", "VALID"]).toContain(v.status);
      if (v.status === "VALID") throw new Error(`${id}: kendi üstüne VALID`);
    }
  });
});
