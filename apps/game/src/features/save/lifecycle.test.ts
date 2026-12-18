import { ContentDb, type ContentPack } from "@minik/content";
import { createProfile, createRegistry, encodeSnapshot, exportIsland, loadProfile, nullLog, ok, err, SaveManager, savePaths, settings, Store, type FileStat, type Storage, type StorageResult } from "@minik/core";
import { SAVE_VERSION, type SaveRoot } from "@minik/schema";
import { describe, expect, it } from "vitest";
import corePack from "../../../../../packages/content/dist/core.pack.json";
import { applyImport, buildExport, cardOf, finishPendingWipe, inspectImport, problemOf, restoreOnRecovery, runWipeOps, supportCode, wipeBackupBytes, writeRecoveredRoot } from "./lifecycle";

// Simple in-memory Storage (the crash model is in testkit; only the flows here).
class MapStorage implements Storage {
  files = new Map<string, Uint8Array>();
  async write(p: string, b: Uint8Array, _sync = true): StorageResult<void> {
    this.files.set(p, b.slice());
    return ok(undefined);
  }
  async append(p: string, b: Uint8Array, _sync = true): StorageResult<void> {
    const prev = this.files.get(p) ?? new Uint8Array();
    const n = new Uint8Array(prev.length + b.length);
    n.set(prev);
    n.set(b, prev.length);
    this.files.set(p, n);
    return ok(undefined);
  }
  async read(p: string): StorageResult<Uint8Array> {
    const v = this.files.get(p);
    return v ? ok(v) : err({ code: "not_found" });
  }
  async rename(a: string, b: string): StorageResult<void> {
    const v = this.files.get(a);
    if (!v) return err({ code: "not_found" });
    this.files.set(b, v);
    this.files.delete(a);
    return ok(undefined);
  }
  async remove(p: string): StorageResult<void> {
    this.files.delete(p);
    return ok(undefined);
  }
  async list(dir: string): StorageResult<string[]> {
    const pre = `${dir}/`;
    return ok([...this.files.keys()].filter((k) => k.startsWith(pre) && !k.slice(pre.length).includes("/")).map((k) => k.slice(pre.length)).sort());
  }
  async stat(p: string): StorageResult<FileStat> {
    const v = this.files.get(p);
    return v ? ok({ size: v.length }) : err({ code: "not_found" });
  }
  async syncDir(): StorageResult<void> {
    return ok(undefined);
  }
  async freeSpace(): StorageResult<number> {
    return ok(1 << 30);
  }
}

const content = new ContentDb([corePack as unknown as ContentPack]);
const DEV_A = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const DEV_B = "1a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4e";
const PLAYER_A = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";
const PLAYER_B = "7b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b71";
const profile = (playerId: string, deviceId: string, seed: number) => createProfile({ playerId, deviceId, createdAt: 1_790_000_000_000, seed, contentVersion: content.contentVersion, appBuild: 1, manifestHash: "t" });
const check = { content, contentVersion: content.contentVersion };

/** A played island: Coins + game clock advanced. */
function playedStore(clock: { ms: number }): Store {
  const s = new Store(createRegistry(), profile(PLAYER_A, DEV_A, 7), { content, gameClock: () => clock.ms });
  for (const n of [5, 9, 11]) {
    clock.ms += 61_000;
    const r = s.dispatch({ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n, reason: "test" } }, "system");
    expect(r.ok).toBe(true);
  }
  return s;
}

async function persist(storage: Storage, s: Store): Promise<SaveManager> {
  const m = new SaveManager({ storage, store: s, wallClock: { nowMs: () => 1_790_000_100_000 }, log: nullLog, appBuild: 1 });
  await m.start();
  return m;
}

const load = (storage: Storage) => loadProfile({ storage, registry: createRegistry(), log: nullLog, storeOptions: { content } });

describe("oynama süresi kayda", () => {
  it("her komut gameMs'i playTimeMs'e yazar; günlükten yeniden oynatma aynı süreyi verir", async () => {
    const clock = { ms: 0 };
    const s = playedStore(clock);
    expect(s.getRoot().meta.playTimeMs).toBe(183_000);
    expect(cardOf(s.getRoot()).playMin).toBe(3);
    const storage = new MapStorage();
    const m = await persist(storage, s);
    // The command after the snapshot is only in the log: loading replays forward, duration unchanged.
    clock.ms += 30_000;
    s.dispatch({ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n: 1, reason: "t" } }, "system");
    await m.flush();
    const out = await load(storage);
    expect(out.kind).toBe("loaded");
    if (out.kind !== "loaded") return;
    expect(out.replayed).toBe(1);
    expect(out.store.getRoot().meta.playTimeMs).toBe(213_000);
  });
});

describe(".minik dışa aktar -> temizle -> içe aktar", () => {
  it("aynı ada geri gelir; mevcut ada otomatik yedeklenir; kimlik kuralları", async () => {
    const clock = { ms: 0 };
    const src = playedStore(clock);
    const bytes = buildExport(src.getRoot(), { exportedAt: 1_790_000_200_000, appVersion: "1.0.0", platform: "web" });
    // Wipe: a brand-new profile on another device.
    const storage = new MapStorage();
    const local = new Store(createRegistry(), profile(PLAYER_B, DEV_B, 3), { content });
    const m = await persist(storage, local);
    const r = inspectImport(bytes, check);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.card).toEqual(cardOf(src.getRoot()));
    m.stop();
    const res = await applyImport({ storage, current: local.getRoot(), profile: r.profile, unverified: r.unverified, appBuild: 1, nowMs: 1_790_000_300_000 });
    expect(res.ok).toBe(true);
    expect([...storage.files.keys()].some((k) => k.startsWith(`${savePaths.NAMED}/pre-import-`))).toBe(true);
    const out = await load(storage);
    expect(out.kind).toBe("loaded");
    if (out.kind !== "loaded") return;
    const got = out.store.getRoot();
    expect(got.wallet).toEqual({ ...src.getRoot().wallet, entitlements: local.getRoot().wallet.entitlements });
    expect(got.islands).toEqual(src.getRoot().islands);
    expect(got.meta.playTimeMs).toBe(src.getRoot().meta.playTimeMs);
    expect(got.meta.playerId).toBe(PLAYER_A);
    expect(got.meta.deviceId).toBe(DEV_B);
  });

  it("bozuk / kesik / yeni sürüm / yedek olmayan dosya -> resimli hata türü, istisna yok", () => {
    const clock = { ms: 0 };
    const src = playedStore(clock);
    const good = buildExport(src.getRoot(), { exportedAt: 1, appVersion: "1.0.0", platform: "web" });
    const bad = good.slice();
    const mid = bad.length >> 1;
    bad[mid] = (bad[mid] ?? 0) ^ 0xff;
    const cases: Array<[Uint8Array, string]> = [
      [new Uint8Array([1, 2, 3]), "broken"],
      [good.slice(0, good.length >> 1), "broken"],
      [new TextEncoder().encode("merhaba dünya, bu bir ada değil"), "broken"],
      [new Uint8Array(0), "broken"],
    ];
    for (const [b, want] of cases) {
      const r = inspectImport(b, check);
      expect(r.ok, want).toBe(false);
      if (!r.ok) expect(r.problem).toBe(want);
    }
    // A file whose section digest does not match is also rejected or accepted as flagged (MAC); no crash.
    expect(() => inspectImport(bad, check)).not.toThrow();
    const older = inspectImport(good, { content, contentVersion: "0.0.1" });
    expect(older.ok).toBe(false);
    if (!older.ok) expect(older.problem).toBe("newer");
    const view = inspectImport(exportIsland(src.getRoot(), { exportedAt: 1, appVersion: "1.0.0", platform: "web" }), check);
    expect(view.ok).toBe(false);
    if (!view.ok) expect(view.problem).toBe("notBackup");
    expect(problemOf("migration_failed")).toBe("old");
    expect(problemOf("newer_save")).toBe("newer");
    expect(problemOf("schema")).toBe("broken");
  });
});

describe("Verilerimi sil", () => {
  it("kapı -> kod -> otomatik yedek -> silme -> açılış yeni profil; yedek okunur kalır", async () => {
    const clock = { ms: 0 };
    const s = playedStore(clock);
    const storage = new MapStorage();
    await storage.write("device/id", new TextEncoder().encode(DEV_A), true);
    const m = await persist(storage, s);
    await m.flush();
    const W = settings.dataWipe;
    const seq = s.getRoot().meta.seq;
    let f = W.step(W.start(), { kind: "gate_passed", scope: "delete_data" }, seq);
    f = W.step(f, { kind: "summary_ok", seed: 42, nowMs: 1_790_000_000_000 }, seq);
    f = W.step(f, { kind: "code", input: f.code! }, seq);
    expect(f.step).toBe("backup");
    expect(await runWipeOps(storage, W.ops(f), () => wipeBackupBytes(s.getRoot(), 1, 1_790_000_000_000))).toBe(true);
    f = W.step(f, { kind: "backup_done", ok: true }, seq);
    m.stop();
    expect(await runWipeOps(storage, W.ops(f), () => new Uint8Array())).toBe(true);
    expect([...storage.files.keys()].filter((k) => !k.startsWith("wipe-backup/"))).toEqual([]);
    expect((await load(storage)).kind).toBe("fresh");
    const backup = [...storage.files.keys()].find((k) => k.startsWith("wipe-backup/"))!;
    expect(backup).toBeDefined();
  });

  it("işaret dosyası kaldıysa açılışta silme tamamlanır", async () => {
    const storage = new MapStorage();
    const m = await persist(storage, new Store(createRegistry(), profile(PLAYER_A, DEV_A, 1), { content }));
    m.stop();
    await storage.write("device/id", new Uint8Array([1]), true);
    await storage.write("wipe.marker", new Uint8Array([1]), true);
    expect(await finishPendingWipe(storage)).toBe(true);
    expect(storage.files.size).toBe(0);
    expect(await finishPendingWipe(storage)).toBe(false);
  });
});

describe("kurtarma ekranı", () => {
  async function corrupted(): Promise<MapStorage> {
    const storage = new MapStorage();
    await storage.write("device/id", new TextEncoder().encode(DEV_A), true);
    const m = await persist(storage, new Store(createRegistry(), profile(PLAYER_A, DEV_A, 1), { content }));
    m.stop();
    for (const k of [...storage.files.keys()]) if (k.endsWith(".mks")) storage.files.set(k, new Uint8Array([9, 9, 9, 9]));
    return storage;
  }

  it("yeni başla: eski dosyalar corrupt/ altına, yeni kök yüklenir", async () => {
    const storage = await corrupted();
    expect((await load(storage)).kind).toBe("recovery");
    const fresh = profile(PLAYER_B, DEV_A, 5);
    expect(await writeRecoveredRoot(storage, fresh, 1, 1_790_000_000_000)).toBe(true);
    const out = await load(storage);
    expect(out.kind).toBe("loaded");
    if (out.kind === "loaded") expect(out.store.getRoot().meta.playerId).toBe(PLAYER_B);
    expect([...storage.files.keys()].some((k) => k.startsWith(`${savePaths.CORRUPT}/archived-`))).toBe(true);
  });

  it("yedekten dön: .minik dosyasındaki ada bu cihazın kimliğiyle gelir", async () => {
    const storage = await corrupted();
    const src = playedStore({ ms: 0 });
    const r = inspectImport(buildExport(src.getRoot(), { exportedAt: 1, appVersion: "1.0.0", platform: "web" }), check);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(await restoreOnRecovery({ storage, base: profile(PLAYER_B, DEV_B, 2), profile: r.profile, unverified: r.unverified, appBuild: 1, nowMs: 1 })).toBe(true);
    const out = await load(storage);
    expect(out.kind).toBe("loaded");
    if (out.kind !== "loaded") return;
    expect(out.store.getRoot().wallet.balances).toEqual(src.getRoot().wallet.balances);
    expect(out.store.getRoot().meta.deviceId).toBe(DEV_B);
  });

  it("daha yeni sürümün kaydı: yükleyici newer der (ekran yazmaz)", async () => {
    const storage = new MapStorage();
    const root: SaveRoot = profile(PLAYER_A, DEV_A, 1);
    const bytes = encodeSnapshot({ root, saveVersion: SAVE_VERSION + 1, contentVersion: root.meta.contentVersion, appBuild: 1, createdAtMs: 1, writtenAtMs: 1, deviceId: DEV_A, playerId: PLAYER_A, seq: 3 });
    await storage.write(`${savePaths.SLOT}/${savePaths.snapName(3)}`, bytes, true);
    expect((await load(storage)).kind).toBe("newer");
    expect(supportCode(1, "newer", ["x"])).toMatch(/^[A-Z2-9]{8}$/);
    expect(supportCode(1, "recovery", ["a"])).not.toBe(supportCode(1, "recovery", ["b"]));
  });
});
