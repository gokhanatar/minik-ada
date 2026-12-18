import { createProfile, createRegistry, deriveSnapshot, encodePayload, exportFullBackup, exportIsland, importIsland, Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import type { SaveRoot } from "@minik/schema";
import { compareVectors, NullSyncService, type SyncService } from "@minik/services";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, TEST_PLAYER } from "./content-fixture";
import { FakeServer, FakeSyncService, HISTORY_KEEP } from "./fake-server";

/**
 * Sync and visit payload contract tests (docs/40 §6 SYN-Cxx, plan §7.10). The fake server
 * stands in for the real backend; in 1.5 the same tests run against the real implementation.
 */

let content: ContentDb;
// Content compilation can exceed 10 s under load.
beforeAll(() => {
  content = loadRepoContent();
}, 120_000);

const DEV_A = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const DEV_B = "1b2c3d4e-5f60-4b7c-9d8e-0f1a2b3c4d5e";
const DEV_C = "2c3d4e5f-6071-4c8d-ae9f-1a2b3c4d5e6f";
const CV = "1.0.0";

class Device {
  store: Store;
  sync: FakeSyncService;
  private placed = 0;

  constructor(
    server: FakeServer,
    deviceId: string,
    appContentVersion = CV,
  ) {
    const root = createProfile({ playerId: TEST_PLAYER, deviceId, createdAt: 1_790_000_000_000, seed: 7, contentVersion: CV, appBuild: 1, manifestHash: "t" });
    this.store = new Store(createRegistry(), root, { content });
    this.sync = new FakeSyncService({
      server,
      content,
      contentVersion: appContentVersion,
      device: { getRoot: () => this.store.getRoot(), setRoot: (r) => (this.store = new Store(createRegistry(), r, { content })) },
    });
  }

  get root(): SaveRoot {
    return this.store.getRoot();
  }

  /** Local progress: currency + one chest on the island (so the island diff is visible). */
  change(): void {
    fundStore(this.store, 10);
    const x = -120 + 16 * (this.placed % 15);
    const z = -120 + 16 * Math.floor(this.placed / 15) + (this.root.meta.deviceId === DEV_A ? 0 : 128);
    this.placed++;
    const r = this.store.dispatch({ type: "island.placeObject", payload: { ref: "deco.prop.crate_01", pos: [x, 0, z], yaw: 0 } });
    if (!r.ok) throw new Error(r.code);
  }
}

const island = (r: SaveRoot) => encodePayload(deriveSnapshot(r));

function setup() {
  const server = new FakeServer({ content, contentVersion: CV });
  return { server, a: new Device(server, DEV_A), b: new Device(server, DEV_B) };
}

describe("SyncService sözleşmesi: Null (1.0)", () => {
  it("SYN-C01/C02: notifyLocalSnapshot fırlatmaz, bloklamaz; syncNow -> disabled, ağ yok", async () => {
    const services: SyncService[] = [new NullSyncService(), setup().a.sync];
    for (const s of services) {
      const t0 = performance.now();
      s.notifyLocalSnapshot({ playerId: TEST_PLAYER, deviceId: DEV_A, seq: 1, vv: {}, checksum: "", size: 0, saveVersion: 1, contentVersion: CV, as: 1, playTimeSec: 0, objectCount: 0, lastChangeAt: 0 });
      expect(performance.now() - t0).toBeLessThan(5);
    }
    const n = new NullSyncService();
    expect(n.capabilities().cloudSave).toBe(false);
    expect(n.getState()).toBe("disabled");
    expect(await n.syncNow("launch")).toEqual({ ok: true, value: { status: "disabled" } });
    expect(n.getConflict()).toBeNull();
    expect((await n.resolveConflict("local")).ok).toBe(false);
    expect(await n.listCloudBackups()).toEqual({ ok: true, value: [] });
  });
});

describe("SyncService sözleşmesi: sahte sunucu", () => {
  it("SYN-C03: tek cihaz N anlık görüntü -> sunucuda en yenisi, geçmiş <= 3", async () => {
    const { server, a } = setup();
    for (let i = 0; i < 6; i++) {
      a.change();
      expect((await a.sync.syncNow("milestone")).ok && a.sync.getState()).toBe("idle");
    }
    const ins = server.inspect(TEST_PLAYER);
    expect(ins.current?.meta.seq).toBe(a.root.meta.seq);
    expect(ins.history.length).toBeLessThanOrEqual(HISTORY_KEEP);
    // No change -> no re-push.
    expect(await a.sync.syncNow("background")).toEqual({ ok: true, value: { status: "up_to_date" } });
  });

  it("SYN-C04: ikinci cihaz boş başlar -> pulled; ada bayt-eşit; ardından iki taraf da güncel (ping-pong yok)", async () => {
    const { a, b } = setup();
    a.change();
    a.change();
    await a.sync.syncNow("manual");
    expect(await b.sync.syncNow("launch")).toEqual({ ok: true, value: { status: "pulled" } });
    expect(island(b.root)).toEqual(island(a.root));
    expect(b.root.meta.deviceId).toBe(DEV_B);
    expect(b.sync.backups).toHaveLength(1); // automatic backup before pull
    expect((await b.sync.syncNow("interval")).ok && b.sync.getState()).toBe("idle");
    expect(await b.sync.syncNow("interval")).toEqual({ ok: true, value: { status: "up_to_date" } });
    expect(await a.sync.syncNow("interval")).toEqual({ ok: true, value: { status: "up_to_date" } });
  });

  it("SYN-C05: ayrışma -> çatışma; otomatik birleştirme yok, hiçbir veri değişmez", async () => {
    const { server, a, b } = setup();
    a.change();
    await a.sync.syncNow("manual");
    await b.sync.syncNow("manual");
    a.change();
    b.change();
    await a.sync.syncNow("manual");
    const serverBefore = server.inspect(TEST_PLAYER).current!.bytes;
    const bBefore = b.root;
    expect(await b.sync.syncNow("manual")).toEqual({ ok: true, value: { status: "conflict" } });
    expect(b.sync.getState()).toBe("conflict");
    expect(b.root).toBe(bBefore);
    expect(server.inspect(TEST_PLAYER).current!.bytes).toEqual(serverBefore);
    const c = b.sync.getConflict()!;
    expect(c.local.device).toBe("this");
    expect(c.remote.device).toBe("other");
    expect(compareVectors(c.local.meta.vv, c.remote.meta.vv)).toBe("concurrent");
    // The remote version can be browsed in visit mode.
    const p = await b.sync.previewRemote();
    expect(p.ok && encodePayload(p.value.snapshot)).toEqual(island(a.root));
    // Sync stops while in conflict.
    expect(await b.sync.syncNow("interval")).toEqual({ ok: true, value: { status: "conflict" } });
  });

  async function diverged() {
    const ctx = setup();
    ctx.a.change();
    await ctx.a.sync.syncNow("manual");
    await ctx.b.sync.syncNow("manual");
    ctx.a.change();
    ctx.b.change();
    ctx.b.change();
    await ctx.a.sync.syncNow("manual");
    await ctx.b.sync.syncNow("manual");
    return ctx;
  }

  it("SYN-C06: çatışmada `local` seçimi -> sunucu current = yerel; diğeri conflict/'ta; vv birleşik", async () => {
    const { server, a, b } = await diverged();
    const aIsland = island(a.root);
    const aVv = server.inspect(TEST_PLAYER).current!.meta.vv;
    expect((await b.sync.resolveConflict("local")).ok).toBe(true);
    const ins = server.inspect(TEST_PLAYER);
    expect(island(b.root)).not.toEqual(aIsland);
    expect(ins.current!.meta.deviceId).toBe(DEV_B);
    expect(ins.conflict.some((s) => s.meta.deviceId === DEV_A)).toBe(true);
    expect(compareVectors(ins.current!.meta.vv, aVv)).toBe("ahead");
    // On its next sync, A pulls B's island.
    expect(await a.sync.syncNow("launch")).toEqual({ ok: true, value: { status: "pulled" } });
    expect(island(a.root)).toEqual(island(b.root));
  });

  it("SYN-C07: çatışmada `remote` seçimi -> yerel = uzak; eski yerel çatışma yedeğinde; sonuç hemen itilir", async () => {
    const { server, a, b } = await diverged();
    const bOld = island(b.root);
    expect((await b.sync.resolveConflict("remote")).ok).toBe(true);
    expect(island(b.root)).toEqual(island(a.root));
    const backedUp = b.sync.backups.map((x) => importIsland(x, { content, contentVersion: CV })).map((r) => (r.ok ? encodePayload(r.snapshot) : null));
    expect(backedUp).toContainEqual(bOld);
    expect(server.inspect(TEST_PLAYER).current!.meta.deviceId).toBe(DEV_B);
    expect(b.sync.getState()).toBe("idle");
    const sa = await a.sync.syncNow("launch");
    expect(sa.ok && ["pulled", "up_to_date"]).toContain(sa.ok ? sa.value.status : "");
    expect(island(a.root)).toEqual(island(b.root));
  });

  it("SYN-C08: yükleme ortasında kopma -> current asla yarım dosya olmaz", async () => {
    const { server, a } = setup();
    a.change();
    await a.sync.syncNow("manual");
    const good = server.inspect(TEST_PLAYER).current!.bytes;
    a.change();
    const size = a.sync.exportLocal().bytes.length;
    for (const cut of [0, 1, 12, 100, Math.floor(size / 2), size - 33, size - 1]) {
      server.faults.cutUploadAt = cut;
      const r = await a.sync.syncNow("manual");
      expect(r.ok, `kesim ${cut}`).toBe(false);
      expect(server.inspect(TEST_PLAYER).current!.bytes).toEqual(good);
      expect(importIsland(server.inspect(TEST_PLAYER).current!.bytes, { content, contentVersion: CV }).ok).toBe(true);
    }
    server.faults.cutUploadAt = null;
    expect(await a.sync.syncNow("manual")).toEqual({ ok: true, value: { status: "pushed" } });
  });

  it("SYN-C09: aynı requestId iki kez -> tek terfi", async () => {
    const { server, a } = setup();
    a.change();
    const local = a.sync.exportLocal();
    const t1 = await server.syncBegin({ requestId: "req-dup-0001", meta: local.meta, appContentVersion: CV });
    const t2 = await server.syncBegin({ requestId: "req-dup-0001", meta: local.meta, appContentVersion: CV });
    if (!t1.ok || !t2.ok) throw new Error("begin");
    expect(await server.upload(t1.value.ticket!.uploadPath, local.bytes)).toEqual({ ok: true, value: "promoted" });
    expect(await server.upload(t2.value.ticket!.uploadPath, local.bytes)).toEqual({ ok: true, value: "promoted" });
    const ins = server.inspect(TEST_PLAYER);
    expect(ins.history).toHaveLength(0);
    expect(ins.conflict).toHaveLength(0);
  });

  it("SYN-C10: sunucuda daha yeni contentVersion -> ne itme ne çekme; yerel oynanış sürer", async () => {
    const server = new FakeServer({ content, contentVersion: CV });
    const a = new Device(server, DEV_A);
    a.change();
    await a.sync.syncNow("manual");
    const old = new Device(server, DEV_C, "0.9.0");
    const before = old.root;
    expect(await old.sync.syncNow("launch")).toEqual({ ok: true, value: { status: "deferred" } });
    expect(old.root).toBe(before);
    old.change();
    expect(old.root.meta.seq).toBeGreaterThan(before.meta.seq);
  });

  it("SYN-C11: bozuk indirme -> yerel kayıt değişmez", async () => {
    const { server, a, b } = setup();
    a.change();
    await a.sync.syncNow("manual");
    server.faults.corruptDownload = true;
    const before = b.root;
    const r = await b.sync.syncNow("launch");
    expect(r.ok).toBe(false);
    expect(b.root).toBe(before);
    expect(b.sync.getState()).toBe("error");
  });

  it("SYN-C12: geriye giden seq -> denied", async () => {
    const { a } = setup();
    a.change();
    a.change();
    await a.sync.syncNow("manual");
    const r = a.root;
    // A device restored from an old backup with the same deviceId (OS backup misconfiguration).
    a.store = new Store(createRegistry(), { ...r, meta: { ...r.meta, seq: 1, sync: { ...r.meta.sync, lastUploadedSeq: null } } }, { content });
    const res = await a.sync.syncNow("launch");
    expect(res.ok === false && res.error.code).toBe("denied");
  });

  it("özellik: rastgele değişiklik/senkron/çözüm dizileri -> current her zaman geçerli kap, vv tekdüze artar, sessiz kayıp yok", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.constantFrom("ca", "cb", "sa", "sb", "rl", "rr"), { minLength: 4, maxLength: 16 }), async (steps) => {
        const { server, a, b } = setup();
        let lastVv: Record<string, number> | null = null;
        const pushedByA: number[] = [];
        for (const s of steps) {
          if (s === "ca") a.change();
          else if (s === "cb") b.change();
          else if (s === "sa" || s === "sb") {
            const d = s === "sa" ? a : b;
            const r = await d.sync.syncNow("manual");
            if (r.ok && r.value.status === "pushed" && d === a) pushedByA.push(a.root.meta.seq);
          } else {
            for (const d of [a, b]) if (d.sync.getState() === "conflict") await d.sync.resolveConflict(s === "rl" ? "local" : "remote");
          }
          const cur = server.inspect(TEST_PLAYER).current;
          if (cur) {
            expect(importIsland(cur.bytes, { content, contentVersion: CV }).ok).toBe(true);
            if (lastVv) expect(["ahead", "equal"]).toContain(compareVectors(cur.meta.vv, lastVv));
            lastVv = { ...cur.meta.vv };
          }
        }
        // Every snapshot A pushed is in current, history or conflict/, or is the ancestor of a later version.
        const ins = server.inspect(TEST_PLAYER);
        for (const seq of pushedByA) {
          const kept = [ins.current, ...ins.history, ...ins.conflict].some((x) => x && (x.meta.vv[DEV_A] ?? 0) >= seq);
          expect(kept).toBe(true);
        }
      }),
      { numRuns: 20 },
    );
  });
});

describe("ziyaret yükü ve sunucu doğrulaması (plan §7.10)", () => {
  it("ziyaret yükü yükle/çek bayt-eşit; tam yedek ziyaret yükü olarak kabul edilmez", async () => {
    const { server, a } = setup();
    a.change();
    const snap = exportIsland(a.root, { exportedAt: 0, appVersion: "t", platform: "web" });
    expect((await server.putIslandSnapshot(TEST_PLAYER, snap)).ok).toBe(true);
    const back = await server.getIslandSnapshot(TEST_PLAYER);
    expect(back.ok && back.value).toEqual(snap);
    const full = exportFullBackup(a.root, { exportedAt: 0, appVersion: "t", platform: "web" });
    const r = await server.putIslandSnapshot(TEST_PLAYER, full);
    expect(r.ok === false && r.error.detail).toBe("wrong_kind");
    expect((await server.getIslandSnapshot("yok")).ok).toBe(false);
  });

  it("sunucu ve istemci aynı doğrulayıcı: aynı bayt -> aynı rapor", () => {
    const server = new FakeServer({ content, contentVersion: CV });
    const base = new Device(server, DEV_A);
    base.change();
    const good = exportIsland(base.root, { exportedAt: 0, appVersion: "t", platform: "web" });
    const variants = [good, good.subarray(0, 50), good.map((x, i) => (i === good.length - 1 ? x ^ 1 : x)), new Uint8Array(100)];
    for (const v of variants) {
      expect(server.validate(v, "island_snapshot")).toEqual(importIsland(v, { content, contentVersion: CV, expectKind: "island_snapshot" }));
    }
  });

  it("plan doğrulama: sunucu istemcinin doğrulayıcısını aynen çalıştırır; yoksa unavailable", async () => {
    const none = new FakeServer({ content, contentVersion: CV });
    expect((await none.validatePlan(new Uint8Array(4))).ok).toBe(false);
    const seen: Uint8Array[] = [];
    const validator = (b: Uint8Array) => {
      seen.push(b);
      return b.length > 0 ? { ok: true } : { ok: false, reason: "too_small" };
    };
    const s = new FakeServer({ content, contentVersion: CV, planValidator: validator });
    expect((await s.validatePlan(new Uint8Array(4))).ok).toBe(true);
    const bad = await s.validatePlan(new Uint8Array(0));
    expect(bad.ok === false && bad.error.detail).toBe("too_small");
    expect(seen).toHaveLength(2);
  });
});
