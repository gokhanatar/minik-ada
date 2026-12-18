import {
  createProfile,
  createRegistry,
  deriveSnapshot,
  encodeMinik,
  encodePayload,
  exportFullBackup,
  exportIsland,
  importIsland,
  loadProfile,
  MINIK_LIMITS,
  minikFileName,
  nullLog,
  readMinik,
  readMinikHeader,
  replaceProfile,
  restoreFromImport,
  SaveManager,
  savePaths,
  SNAPSHOT_LIMITS,
  Store,
  toPersisted,
  type ImportContent,
  type IslandSnapshot,
  type MinikHeader,
} from "@minik/core";
import type { ContentDb } from "@minik/content";
import type { SaveRoot } from "@minik/schema";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";
import { MemoryStorage } from "./memory-storage";

/** Island export/import (docs/41 §3.4–3.6, IMP-Cxx). */

let content: ContentDb;
let ctx: { content: ImportContent; contentVersion: string };
// Content compilation can exceed 10 s under load.
beforeAll(() => {
  content = loadRepoContent();
  ctx = { content, contentVersion: "1.0.0" };
}, 120_000);

const OPTS = { exportedAt: 1_790_000_000_000, appVersion: "1.0.0", platform: "web" as const };
const OTHER_PLAYER = "7c2d3e4f-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
const OTHER_DEVICE = "9e8d7c6b-5a49-4382-b1c0-d9e8f7a6b5c4";

function islandStore(): Store {
  const s = newGameStore(content);
  fundStore(s, 500);
  const placements: [string, number, number][] = [
    ["deco.seat.bench_01", 0, 8],
    ["deco.water.well_01", -56, -56],
    ["deco.plant.flower_01", 40, 40],
    ["deco.prop.crate_01", -104, 88],
    ["deco.light.lantern_01", 88, -104],
  ];
  for (const [ref, x, z] of placements) {
    const r = s.dispatch({ type: "island.placeObject", payload: { ref, pos: [x, 0, z], yaw: 0 } });
    if (!r.ok) throw new Error(`${ref}: ${r.code}`);
  }
  return s;
}

function snapOf(bytes: Uint8Array): { header: MinikHeader; snap: IslandSnapshot } {
  const r = importIsland(bytes, ctx);
  if (!r.ok) throw new Error(String(r.reasons));
  return { header: r.report.header!, snap: r.snapshot };
}

function reencode(bytes: Uint8Array, mutate: (s: IslandSnapshot, h: MinikHeader) => { snap: unknown; header?: unknown }): Uint8Array {
  const { header, snap } = snapOf(bytes);
  const m = mutate(structuredClone(snap), structuredClone(header));
  return encodeMinik({ kind: "island_snapshot", header: (m.header ?? header) as MinikHeader, snap: m.snap });
}

describe("dışa aktar -> içe aktar", () => {
  it("island_snapshot gidiş-dönüş bayt-eşit ve belirleyici", () => {
    const root = islandStore().getRoot();
    const a = exportIsland(root, OPTS);
    expect(exportIsland(root, OPTS)).toEqual(a);
    const r = importIsland(a, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.report).toMatchObject({ outcome: "ok", kind: "island_snapshot", quarantined: 0, unverified: false, droppedNames: 0 });
    expect(r.profile).toBeNull();
    expect(r.snapshot.island.objects).toHaveLength(5);
    expect(new Set(r.snapshot.ids)).toEqual(new Set(["deco.seat.bench_01", "deco.water.well_01", "deco.plant.flower_01", "deco.prop.crate_01", "deco.light.lantern_01"]));
    // Re-encoding with the imported parts = the original bytes.
    expect(encodeMinik({ kind: "island_snapshot", header: r.report.header!, snap: r.snapshot, flags: 4 })).toEqual(a);
    expect(readMinikHeader(a)).toMatchObject({ kind: "island_snapshot", as: root.islands[0]!.level, objectCount: 5 });
    expect(minikFileName(OPTS.exportedAt)).toMatch(/^minik-ada-\d{8}\.minik$/);
  });

  it("island_snapshot özel veri taşımaz (IMP-C03): PRIV yok, playerId/deviceId/para yok", () => {
    const root = islandStore().getRoot();
    const file = readMinik(exportIsland(root, OPTS));
    expect(file.ok).toBe(true);
    if (!file.ok) return;
    expect(file.sections.PRIV).toBeUndefined();
    const text = JSON.stringify([file.header, file.sections.SNAP]);
    for (const secret of [TEST_PLAYER, TEST_DEVICE, "cur.soft.sikke_01", "res.raw.wood_01", "settings", "wallet", "inventory"]) expect(text).not.toContain(secret);
  });

  it("tam yedek (island_full) geri yüklenince ada ve ilerleme eşit; kimlik kuralları uygulanır (IMP-C01, C10)", () => {
    const src = islandStore();
    const root = src.getRoot();
    const bytes = exportFullBackup(root, OPTS);
    const r = importIsland(bytes, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok || !r.profile) return;
    expect(r.report.kind).toBe("island_full");

    const local = createProfile({ playerId: OTHER_PLAYER, deviceId: OTHER_DEVICE, createdAt: 1, seed: 3, contentVersion: "1.0.0", appBuild: 1, manifestHash: "x" });
    const localWithGuard: SaveRoot = { ...local, meta: { ...local.meta, seq: 999 }, player: { ...local.player, settings: { ...local.player.settings, relaxations: ["shareSheet"] } } };
    const restored = restoreFromImport(localWithGuard, r.profile, { unverified: r.report.unverified });

    expect(restored.meta.playerId).toBe(TEST_PLAYER); // the one in the file is adopted
    expect(restored.meta.deviceId).toBe(OTHER_DEVICE); // this device's stays
    expect(restored.meta.seq).toBe(1000);
    expect(restored.meta.sync.vector[OTHER_DEVICE]).toBe(1000);
    expect(restored.player.settings.relaxations).toEqual(["shareSheet"]);
    expect(restored.meta.integrity["flags"]).toEqual(["file_restore", "foreign_import"]);
    expect(restored.meta.playerHistory).toEqual([OTHER_PLAYER]);

    // Island, inventory, wallet balances and the ID table are byte-identical.
    const pick = (x: SaveRoot) => encodePayload({ islands: x.islands, idTable: x.idTable, inventory: x.inventory, currencies: x.wallet.currencies, ledger: x.wallet.ledger, buildings: x.buildings, npcs: x.npcs, research: x.research, stats: x.stats });
    expect(pick(restored)).toEqual(pick(toPersisted(root)));
    // Things that do not go into the file.
    expect(restored.undo).toEqual([]);
    expect(restored.trash).toEqual([]);
    // The visible section is the same as the one derived from the full root.
    expect(encodePayload(r.snapshot)).toEqual(encodePayload(deriveSnapshot(root, { includeDrawings: true })));
  });
});

describe("bozuk / eski / yeni dosyalar (IMP-C04, C09, C11)", () => {
  it("ret kodları: not_a_minik, newer_container, corrupt, too_large", () => {
    const good = exportIsland(islandStore().getRoot(), OPTS);
    const reason = (b: Uint8Array) => {
      const r = importIsland(b, ctx);
      return r.ok ? "ok" : r.report.reason;
    };
    expect(reason(new Uint8Array(10))).toBe("not_a_minik");
    expect(reason(new TextEncoder().encode("merhaba bu bir ada değil, düz metin dosyası ".repeat(4)))).toBe("not_a_minik");
    const newer = good.slice();
    newer[4] = 2;
    expect(reason(newer)).toBe("newer_container");
    const flipped = good.slice();
    flipped[good.length - 60] = flipped[good.length - 60]! ^ 0xff; // inside the SNAP data
    expect(reason(flipped)).toBe("corrupt");
    expect(reason(good.subarray(0, good.length - 7))).toBe("corrupt");
    expect(reason(new Uint8Array(MINIK_LIMITS.fileMax + 1))).toBe("too_large");
  });

  it("MAC bozuk ama özetler doğru -> uyarıyla kabul, unverified (IMP-C11)", () => {
    const good = exportIsland(islandStore().getRoot(), OPTS);
    const tampered = good.slice();
    tampered[tampered.length - 1] = tampered[tampered.length - 1]! ^ 1;
    const r = importIsland(tampered, ctx);
    expect(r.ok).toBe(true);
    expect(r.report.unverified).toBe(true);
    expect(r.report.flags).toContain("mac_mismatch");
  });

  it("daha yeni saveVersion / contentVersion / biçim -> ret; eski sürüm geçiş zincirinden geçer", () => {
    const good = exportIsland(islandStore().getRoot(), OPTS);
    const newerSave = reencode(good, (s, h) => ({ snap: { ...s, saveVersion: 99 }, header: { ...h, saveVersion: 99 } }));
    expect(importIsland(newerSave, ctx).report.reason).toBe("newer_save");
    const newerContent = reencode(good, (s, h) => ({ snap: { ...s, contentVer: "9.0.0" }, header: { ...h, contentVersion: "9.0.0" } }));
    expect(importIsland(newerContent, ctx).report.reason).toBe("newer_content");
    const newerFormat = reencode(good, (s) => ({ snap: { ...s, formatVer: 2 } }));
    expect(importIsland(newerFormat, ctx).report.reason).toBe("newer_format");

    // The app knows save version 2, the file is 1: the visit opens because the snapshot format did not change;
    // a full backup sends the profile through the migration chain (the 1 -> 2 step does not exist yet -> migration_failed).
    expect(importIsland(good, { ...ctx, saveVersion: 2 }).ok).toBe(true);
    const full = exportFullBackup(islandStore().getRoot(), OPTS);
    expect(importIsland(full, { ...ctx, saveVersion: 2 }).report.reason).toBe("migration_failed");
  });

  it("şema dışı alan (beyaz liste) ve tür uyuşmazlığı reddedilir", () => {
    const good = exportIsland(islandStore().getRoot(), OPTS);
    const extra = reencode(good, (s) => ({ snap: { ...s, owner: { ...s.owner, playerId: TEST_PLAYER } } }));
    expect(importIsland(extra, ctx).report.reason).toBe("schema");
    expect(importIsland(good, { ...ctx, expectKind: "island_full" }).report.reason).toBe("wrong_kind");
  });

  it("bulanık: rastgele bozulmuş dosya asla istisna fırlatmaz (IMP-C05)", () => {
    const good = exportFullBackup(islandStore().getRoot(), OPTS);
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.nat(good.length - 1), fc.integer({ min: 1, max: 255 })), { minLength: 1, maxLength: 6 }), fc.nat(good.length), (flips, cut) => {
        const b = good.slice(0, Math.max(1, cut === 0 ? good.length : cut));
        for (const [i, x] of flips) if (i < b.length) b[i] = b[i]! ^ x;
        const r = importIsland(b, ctx);
        expect(typeof r.ok).toBe("boolean");
      }),
      { numRuns: 300 },
    );
  });
});

describe("karantina ve bütçe (IMP-C06, C12)", () => {
  it("bilinmeyen kimlik, ada dışı ve yinelenen uid ayrı nedenlerle karantinaya", () => {
    const good = exportIsland(islandStore().getRoot(), OPTS);
    const bad = reencode(good, (s) => {
      const alien = s.ids.length;
      const objs = [...s.island.objects];
      objs.push([900, alien, 8, 0, 8, 0, 0, 4, 4, 4, 0, 0, 0, 0]);
      objs.push([901, 0, 4000, 0, 8, 0, 0, 4, 4, 4, 0, 0, 0, 0]);
      objs.push([objs[0]![0], 0, 24, 0, 24, 0, 0, 4, 4, 4, 0, 0, 0, 0]);
      objs.push([903, 0, 8, 0, 8, 999, 0, 4, 4, 4, 0, 0, 0, 0]); // out-of-range yaw
      return { snap: { ...s, ids: [...s.ids, "deco.alien.thing_01"], island: { ...s.island, objects: objs } } };
    });
    const r = importIsland(bad, ctx);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.snapshot.island.objects).toHaveLength(5);
    expect(r.report.quarantined).toBe(4);
    expect(r.quarantine.map((q) => q.reason).sort()).toEqual(["duplicate_uid", "outside_island", "schema", "unknown_id"]);
  });

  it("kaldırılmış kimlik canlı karşılığına eşlenir (miras parça sayılır)", () => {
    const good = exportIsland(islandStore().getRoot(), OPTS);
    const legacy: ImportContent = {
      get: <T>(id: string) => (id === "deco.prop.crate_01" ? ({ id, deprecated: true, remapTo: { id: "deco.prop.barrel_01" } } as T) : content.get<T>(id)),
      rule: (n) => content.rule(n),
      resolve: (id) => (id === "deco.prop.crate_01" ? "deco.prop.barrel_01" : id),
    };
    const r = importIsland(good, { ...ctx, content: legacy });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.report.legacyParts).toBe(1);
    expect(r.snapshot.ids).toContain("deco.prop.barrel_01");
    expect(r.snapshot.ids).not.toContain("deco.prop.crate_01");
  });

  it("mutlak tavan üstü nesne -> over_budget; çok büyük koleksiyon çökmeden reddedilir", () => {
    const good = exportIsland(islandStore().getRoot(), OPTS);
    const many = (n: number) =>
      reencode(good, (s) => ({ snap: { ...s, island: { ...s.island, objects: Array.from({ length: n }, (_, i) => [i + 1, 0, 8, 0, 8, 0, 0, 4, 4, 4, 0, 0, 0, 0]) } } }));
    expect(importIsland(many(SNAPSHOT_LIMITS.objects + 1), ctx).report.reason).toBe("over_budget");
    const t0 = Date.now();
    const huge = importIsland(many(70_000), ctx);
    expect(huge.ok).toBe(false);
    expect(Date.now() - t0).toBeLessThan(2_000);
  });

  it("ad süzgeci: filtreden geçmeyen ad atılır, amblem kalır", () => {
    const s = islandStore();
    const root = s.getRoot();
    const named: SaveRoot = { ...root, islands: [{ ...root.islands[0]!, name: { text: "Güneşli Liman", emblem: [1, 2, 3], status: "local_ok" } }, ...root.islands.slice(1)] };
    const bytes = exportIsland(named, OPTS);
    expect(snapOf(bytes).snap.island.name.text).toBe("Güneşli Liman");
    const r = importIsland(bytes, { ...ctx, nameFilter: () => false });
    expect(r.ok && r.snapshot.island.name).toEqual({ emblem: [1, 2, 3], status: "local_ok" });
    expect(r.report.droppedNames).toBe(2); // island name + owner name (island name if there is no player name)
    // An unapproved name never goes out.
    const pending: SaveRoot = { ...named, islands: [{ ...named.islands[0]!, name: { text: "Gizli", emblem: [0, 0, 0], status: "pending" } }] };
    expect(JSON.stringify(readMinik(exportIsland(pending, OPTS)))).not.toContain("Gizli");
  });
});

describe("geri yükleme akışı: önce yedek, sonra değiştir (docs/41 §3.5, IMP-C07)", () => {
  async function setup() {
    const storage = new MemoryStorage();
    const registry = createRegistry();
    const store = new Store(registry, createProfile({ playerId: OTHER_PLAYER, deviceId: OTHER_DEVICE, createdAt: 1, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "x" }), { content });
    fundStore(store, 20);
    const save = new SaveManager({ storage, store, wallClock: { nowMs: () => 1_790_000_000_000 }, log: nullLog, appBuild: 1 });
    await save.start();
    await save.flush();
    await save.snapshot();
    save.stop();
    const file = importIsland(exportFullBackup(islandStore().getRoot(), OPTS), ctx);
    if (!file.ok || !file.profile) throw new Error("file");
    const next = restoreFromImport(store.getRoot(), file.profile, { unverified: false });
    return { storage, registry, current: store.getRoot(), next };
  }

  it("içe aktarma öncesi yedek yazılır, yeni kök açılışta yüklenir", async () => {
    const { storage, registry, current, next } = await setup();
    const r = await replaceProfile({ storage, current, next, appBuild: 1, nowMs: 1_790_000_000_000 });
    expect(r.ok).toBe(true);
    const named = await storage.list(savePaths.NAMED);
    expect(named.ok && named.value.some((n) => n.startsWith("pre-import-"))).toBe(true);
    const loaded = await loadProfile({ storage, registry, log: nullLog });
    expect(loaded.kind).toBe("loaded");
    if (loaded.kind !== "loaded") return;
    expect(loaded.store.getRoot().meta.seq).toBe(next.meta.seq);
    expect(encodePayload(loaded.store.getRoot().islands)).toEqual(encodePayload(next.islands));
  });

  it("her yazma adımında süreç ölse de açılışta ya eski ya yeni kayıt tamdır", async () => {
    for (let n = 0; n < 14; n++) {
      const { storage, registry, current, next } = await setup();
      storage.failAfter(storage.opCount + n);
      try {
        await replaceProfile({ storage, current, next, appBuild: 1, nowMs: 1_790_000_000_000 });
      } catch {
        // injected crash
      }
      storage.crash();
      const loaded = await loadProfile({ storage, registry, log: nullLog });
      expect(loaded.kind, `adım ${n}`).toBe("loaded");
      if (loaded.kind !== "loaded") continue;
      const seq = loaded.store.getRoot().meta.seq;
      expect([current.meta.seq, next.meta.seq], `adım ${n}`).toContain(seq);
      const want = seq === next.meta.seq ? next : current;
      expect(encodePayload(loaded.store.getRoot().islands)).toEqual(encodePayload(want.islands));
    }
  });
});
