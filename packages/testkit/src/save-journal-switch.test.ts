import { createProfile, createRegistry, loadProfile, nullLog, SaveManager, Store, type StorageResult } from "@minik/core";
import { describe, expect, it } from "vitest";
import { MemoryStorage } from "./memory-storage";

/**
 * Günlük geçişi yarışı: anlık görüntü yeni günlüğe geçerken (bayrak çevrildi, başlık henüz yazılmadı) gelen komut
 * başlıksız dosyaya eklenip okunamaz olmamalı (ayarlar / yerleştirme yeniden yüklemede kaybolurdu).
 */

class GatedStorage extends MemoryStorage {
  gate: Promise<void> | null = null;
  override async append(path: string, bytes: Uint8Array, sync = false): StorageResult<void> {
    if (this.gate) await this.gate;
    return super.append(path, bytes, sync);
  }
}

const PID = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";
const DID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

describe("kayıt: günlük geçişi", () => {
  it("anlık görüntü başlarken gelen komut kaybolmaz", async () => {
    const storage = new GatedStorage();
    const registry = createRegistry();
    const root = createProfile({ playerId: PID, deviceId: DID, createdAt: 1_790_000_000_000, seed: 3, contentVersion: "1.0.0", appBuild: 1, manifestHash: "core" });
    const store = new Store(registry, root);
    const wall = { t: 1_790_000_000_000, nowMs() { return (this.t += 60_000); } };
    const mgr = new SaveManager({ storage, store, wallClock: wall, log: nullLog, appBuild: 1, flushRecords: 64 });
    await mgr.start();

    const grant = (n: number) => store.dispatch({ type: "economy.grant", payload: { id: "res.raw.wood_01", n, reason: "t" } });
    grant(1);
    // Yazma sürerken (kuyruk dolu) anlık görüntü başlar ve günlüğü değiştirir; araya gelen komut yeni günlüğe düşer.
    let release!: () => void;
    storage.gate = new Promise<void>((r) => (release = r));
    const inFlight = mgr.flush();
    const snap = mgr.snapshot();
    await new Promise((r) => setTimeout(r, 0));
    grant(2);
    storage.gate = null;
    release();
    await inFlight;
    await snap;
    await mgr.flush();
    const finalSeq = store.getRoot().meta.seq;
    mgr.stop();

    const out = await loadProfile({ storage, registry, log: nullLog });
    expect(out.kind).toBe("loaded");
    if (out.kind !== "loaded") return;
    expect(out.store.getRoot().meta.seq).toBe(finalSeq);
  });

  it("yazma sürerken gelen komut düşmez (boşaltma yazılan adedi sabitler)", async () => {
    const storage = new GatedStorage();
    const registry = createRegistry();
    const root = createProfile({ playerId: PID, deviceId: DID, createdAt: 1_790_000_000_000, seed: 3, contentVersion: "1.0.0", appBuild: 1, manifestHash: "core" });
    const store = new Store(registry, root);
    const wall = { t: 1_790_000_000_000, nowMs() { return (this.t += 60_000); } };
    const mgr = new SaveManager({ storage, store, wallClock: wall, log: nullLog, appBuild: 1, flushRecords: 64 });
    await mgr.start();

    const grant = (n: number) => store.dispatch({ type: "economy.grant", payload: { id: "res.raw.wood_01", n, reason: "t" } });
    grant(1);
    let release!: () => void;
    storage.gate = new Promise<void>((r) => (release = r));
    const inFlight = mgr.flush();
    await new Promise((r) => setTimeout(r, 0));
    grant(2); // yazma sürerken: aynı bekleyen diziye eklenir
    storage.gate = null;
    release();
    await inFlight;
    grant(3);
    await mgr.flush();
    const finalSeq = store.getRoot().meta.seq;
    mgr.stop();

    const out = await loadProfile({ storage, registry, log: nullLog });
    expect(out.kind).toBe("loaded");
    if (out.kind !== "loaded") return;
    expect(out.store.getRoot().meta.seq).toBe(finalSeq);
    expect(out.replayStop).toBeNull();
  });
});
