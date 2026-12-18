import { createProfile, createRegistry, deriveSnapshot, encodePayload, importIsland, Store, type ImportContent } from "@minik/core";
import type { ContentDb } from "@minik/content";
import type { SaveRoot } from "@minik/schema";
import { compareVectors, type SyncService } from "@minik/services";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, TEST_PLAYER } from "../content-fixture";

/**
 * Backend-agnostic SyncService contract (docs/40 §6, plan §7.10): the SAME tests run against the fake server,
 * the Firebase implementation (with the fake server adapter) and the Firebase emulator.
 * Only the `SyncService` surface and the behavior of two devices are tested; server-internal state is not read.
 */

export const DEV_A = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
export const DEV_B = "1b2c3d4e-5f60-4b7c-9d8e-0f1a2b3c4d5e";
const CV = "1.0.0";

export interface DeviceHandle {
  getRoot(): SaveRoot;
  setRoot(root: SaveRoot): void;
}

export type ContractSync = SyncService & { readonly backups: Uint8Array[] };

export interface BackendHarness {
  /** Player ID for this run (UUID v4); `TEST_PLAYER` if absent. On shared backends (emulator) each test uses a new ID for clean server state. */
  readonly playerId?: string;
  /** Creates this device's sync service, connected to the shared server. */
  attach(deviceId: string, device: DeviceHandle, env: { content: ImportContent; contentVersion: string }): ContractSync;
  /** End-of-test cleanup (deletes player data in the emulator). */
  dispose?(): Promise<void>;
}

class Device {
  store: Store;
  sync: ContractSync;
  private placed = 0;

  constructor(
    harness: BackendHarness,
    readonly deviceId: string,
    content: ContentDb,
  ) {
    const root = createProfile({ playerId: harness.playerId ?? TEST_PLAYER, deviceId, createdAt: 1_790_000_000_000, seed: 7, contentVersion: CV, appBuild: 1, manifestHash: "t" });
    this.store = new Store(createRegistry(), root, { content });
    this.sync = harness.attach(deviceId, { getRoot: () => this.store.getRoot(), setRoot: (r) => (this.store = new Store(createRegistry(), r, { content })) }, { content, contentVersion: CV });
  }

  get root(): SaveRoot {
    return this.store.getRoot();
  }

  change(): void {
    fundStore(this.store, 10);
    const x = -120 + 16 * (this.placed % 15);
    const z = -120 + 16 * Math.floor(this.placed / 15) + (this.deviceId === DEV_A ? 0 : 128);
    this.placed++;
    const r = this.store.dispatch({ type: "island.placeObject", payload: { ref: "deco.prop.crate_01", pos: [x, 0, z], yaw: 0 } });
    if (!r.ok) throw new Error(r.code);
  }
}

const island = (r: SaveRoot) => encodePayload(deriveSnapshot(r));

/** If `skip` is true (e.g. no emulator), the suite is skipped. */
export function syncBackendContract(name: string, make: () => Promise<BackendHarness> | BackendHarness, opts: { skip?: boolean } = {}): void {
  let content: ContentDb;

  describe.skipIf(opts.skip === true)(`SyncService arka uç sözleşmesi: ${name}`, () => {
    beforeAll(() => {
      content = loadRepoContent();
    }, 120_000);

    const setup = async () => {
      const h = await make();
      return { h, a: new Device(h, DEV_A, content), b: new Device(h, DEV_B, content) };
    };

    it("SYN-C03: tek cihaz art arda itme -> idle; değişiklik yoksa yeniden itme yok", async () => {
      const { a } = await setup();
      for (let i = 0; i < 4; i++) {
        a.change();
        const r = await a.sync.syncNow("milestone");
        expect(r.ok && r.value.status).toBe("pushed");
        expect(a.sync.getState()).toBe("idle");
      }
      expect(await a.sync.syncNow("background")).toEqual({ ok: true, value: { status: "up_to_date" } });
    });

    it("SYN-C04: ikinci cihaz boş başlar -> pulled; ada bayt-eşit; ardından iki taraf da güncel", async () => {
      const { a, b } = await setup();
      a.change();
      a.change();
      await a.sync.syncNow("manual");
      expect(await b.sync.syncNow("launch")).toEqual({ ok: true, value: { status: "pulled" } });
      expect(island(b.root)).toEqual(island(a.root));
      expect(b.root.meta.deviceId).toBe(DEV_B);
      expect(b.sync.backups).toHaveLength(1);
      expect(await b.sync.syncNow("interval")).toEqual({ ok: true, value: { status: "up_to_date" } });
      expect(await a.sync.syncNow("interval")).toEqual({ ok: true, value: { status: "up_to_date" } });
    });

    it("SYN-C05: ayrışma -> çatışma; otomatik birleştirme yok, yerel veri değişmez; uzak gezilebilir", async () => {
      const { a, b } = await setup();
      a.change();
      await a.sync.syncNow("manual");
      await b.sync.syncNow("manual");
      a.change();
      b.change();
      await a.sync.syncNow("manual");
      const bBefore = b.root;
      expect(await b.sync.syncNow("manual")).toEqual({ ok: true, value: { status: "conflict" } });
      expect(b.sync.getState()).toBe("conflict");
      expect(b.root).toBe(bBefore);
      const c = b.sync.getConflict()!;
      expect(c.local.device).toBe("this");
      expect(c.remote.device).toBe("other");
      expect(compareVectors(c.local.meta.vv, c.remote.meta.vv)).toBe("concurrent");
      const p = await b.sync.previewRemote();
      expect(p.ok && encodePayload(p.value.snapshot)).toEqual(island(a.root));
      expect(await b.sync.syncNow("interval")).toEqual({ ok: true, value: { status: "conflict" } });
    });

    async function diverged() {
      const ctx = await setup();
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

    it("SYN-C06: `local` seçimi -> bu cihazın adası kalır; diğer cihaz sonra bunu çeker", async () => {
      const { a, b } = await diverged();
      const aIsland = island(a.root);
      expect((await b.sync.resolveConflict("local")).ok).toBe(true);
      expect(island(b.root)).not.toEqual(aIsland);
      expect(b.sync.getState()).toBe("idle");
      expect(await a.sync.syncNow("launch")).toEqual({ ok: true, value: { status: "pulled" } });
      expect(island(a.root)).toEqual(island(b.root));
    });

    it("SYN-C07: `remote` seçimi -> yerel = uzak; eski yerel yedekte", async () => {
      const { a, b } = await diverged();
      const bOld = island(b.root);
      expect((await b.sync.resolveConflict("remote")).ok).toBe(true);
      expect(island(b.root)).toEqual(island(a.root));
      const backedUp = b.sync.backups.map((x) => importIsland(x, { content, contentVersion: CV })).map((r) => (r.ok ? encodePayload(r.snapshot) : null));
      expect(backedUp).toContainEqual(bOld);
      expect(b.sync.getState()).toBe("idle");
    });

    it("SYN-C18: yedek listesi üst veriyle gelir; eski yedeğin geri yüklenmesi onu yeni baş yapar (vv tekdüze), diğer cihaz çeker", async () => {
      const { a, b } = await setup();
      let firstSeq = 0;
      let firstIsland: ReturnType<typeof island> | null = null;
      for (let i = 0; i < 3; i++) {
        a.change();
        expect((await a.sync.syncNow("manual")).ok).toBe(true);
        if (i === 0) {
          firstSeq = a.root.meta.seq;
          firstIsland = island(a.root);
        }
      }
      const list = await a.sync.listCloudBackups();
      expect(list.ok).toBe(true);
      const items = list.ok ? list.value : [];
      expect(items.length).toBeGreaterThanOrEqual(1);
      for (const it of items) expect(it.meta.playerId).toBe(a.root.meta.playerId);
      const old = items.find((x) => x.meta.seq === firstSeq);
      expect(old, "ilk itme yedekler arasında").toBeDefined();
      expect((await a.sync.restoreCloudBackup(old!.id)).ok).toBe(true);
      expect(island(a.root)).toEqual(firstIsland);
      expect(a.sync.getState()).toBe("idle");
      expect(await b.sync.syncNow("launch")).toEqual({ ok: true, value: { status: "pulled" } });
      expect(island(b.root)).toEqual(firstIsland);
    });
  });
}
