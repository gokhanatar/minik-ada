import { createProfile, createRegistry, encodePayload, loadProfile, nullLog, SaveManager, Store, toPersisted, type Command } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MemoryStorage } from "./memory-storage";

/**
 * Save-kill tests (plan G2, docs/49): kill the process at every storage operation, reopen.
 * Expected: the loaded state is the full state of a committed seq; no operation reported as
 * durable is lost; no branch crashes.
 */

const PID = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";
const DID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const IDS = ["cur.soft.sikke_01", "cur.play.ilham_01", "res.raw.wood_01", "res.raw.stone_01"];

type Action =
  | { k: "grant"; id: number; n: number }
  | { k: "spend"; id: number; n: number }
  | { k: "batch"; n: number }
  | { k: "undo" }
  | { k: "redo" }
  | { k: "pearl"; n: number }
  | { k: "flush" }
  | { k: "snapshot" };

const actionArb: fc.Arbitrary<Action> = fc.oneof(
  { weight: 5, arbitrary: fc.record({ k: fc.constant("grant" as const), id: fc.nat(3), n: fc.integer({ min: 1, max: 50 }) }) },
  { weight: 3, arbitrary: fc.record({ k: fc.constant("spend" as const), id: fc.nat(3), n: fc.integer({ min: 1, max: 30 }) }) },
  { weight: 1, arbitrary: fc.record({ k: fc.constant("batch" as const), n: fc.integer({ min: 2, max: 6 }) }) },
  { weight: 1, arbitrary: fc.constant({ k: "undo" as const }) },
  { weight: 1, arbitrary: fc.constant({ k: "redo" as const }) },
  { weight: 1, arbitrary: fc.record({ k: fc.constant("pearl" as const), n: fc.integer({ min: 1, max: 3 }) }) },
  { weight: 2, arbitrary: fc.constant({ k: "flush" as const }) },
  { weight: 1, arbitrary: fc.constant({ k: "snapshot" as const }) },
);

const toCommand = (a: Action): Command | null => {
  switch (a.k) {
    case "grant":
      return { type: "economy.grant", payload: { id: IDS[a.id]!, n: a.n, reason: "t" } };
    case "spend":
      return { type: "economy.spend", payload: { id: IDS[a.id]!, n: a.n, reason: "t" } };
    case "batch":
      return { type: "core.batch", payload: { commands: Array.from({ length: a.n }, (_, i) => ({ type: "economy.grant", payload: { id: IDS[i % 4]!, n: i + 1, reason: "b" } })) } };
    case "undo":
      return { type: "history.undo", payload: { stack: "island" } };
    case "redo":
      return { type: "history.redo", payload: { stack: "island" } };
    case "pearl":
      return { type: "wallet.earnPearls", payload: { id: "cur.premium.inci_01", n: a.n, reason: "t" } };
    default:
      return null;
  }
};

/** Comparison: excluding the undo stack (trimmed to the last 20 in the snapshot, docs/39 §3.11). */
const fingerprint = (root: SaveRoot) => {
  const p = toPersisted(root);
  return Array.from(encodePayload({ ...p, undo: [] }), (b) => b.toString(16).padStart(2, "0")).join("");
};

async function runScenario(actions: Action[], crashAt: number) {
  const storage = new MemoryStorage();
  const registry = createRegistry();
  const root = createProfile({ playerId: PID, deviceId: DID, createdAt: 1_790_000_000_000, seed: 3, contentVersion: "1.0.0", appBuild: 1, manifestHash: "core" });
  const store = new Store(registry, root);
  const history = new Map<number, string>([[0, fingerprint(root)]]);
  store.onCommit((rec, st) => history.set(rec.seq, fingerprint(st.root)));
  const wall = { t: 1_790_000_000_000, nowMs() { return (this.t += 60_000); } };
  const mgr = new SaveManager({ storage, store, wallClock: wall, log: nullLog, appBuild: 1, flushRecords: 4 });

  await mgr.start();
  let durableSeq = store.getRoot().meta.seq;
  storage.failAfter(crashAt);

  for (const a of actions) {
    if (storage.isDead) break;
    const cmd = toCommand(a);
    if (cmd) {
      store.dispatch(cmd);
      // An important command (Pearls) is fsynced immediately; wait for it to complete.
      if (a.k === "pearl") {
        try {
          await mgr.flush();
          if (!storage.isDead) durableSeq = store.getRoot().meta.seq;
        } catch {
          break;
        }
      }
      continue;
    }
    try {
      if (a.k === "flush") await mgr.flush();
      else await mgr.snapshot();
      if (!storage.isDead) durableSeq = store.getRoot().meta.seq;
    } catch {
      break;
    }
  }
  const finalSeq = store.getRoot().meta.seq;
  mgr.stop();

  storage.crash();
  const out = await loadProfile({ storage, registry, log: nullLog });
  return { out, durableSeq, finalSeq, history };
}

describe("kayıt: her işlemde çökme", () => {
  it("rastgele senaryolar, rastgele çökme noktası", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(actionArb, { minLength: 5, maxLength: 40 }), fc.integer({ min: 1, max: 120 }), async (actions, crashAt) => {
        const { out, durableSeq, finalSeq, history } = await runScenario(actions, crashAt);
        expect(out.kind).toBe("loaded");
        if (out.kind !== "loaded") return;
        const seq = out.store.getRoot().meta.seq;
        expect(seq).toBeGreaterThanOrEqual(durableSeq);
        expect(seq).toBeLessThanOrEqual(finalSeq);
        expect(fingerprint(out.store.getRoot())).toBe(history.get(seq));
      }),
      { numRuns: 150, seed: 20261001 },
    );
  });

  it("sabit senaryoda her işlem indeksi tek tek denenir", async () => {
    const actions: Action[] = [
      { k: "grant", id: 0, n: 10 },
      { k: "grant", id: 2, n: 5 },
      { k: "flush" },
      { k: "spend", id: 0, n: 3 },
      { k: "snapshot" },
      { k: "pearl", n: 2 },
      { k: "batch", n: 4 },
      { k: "undo" },
      { k: "redo" },
      { k: "flush" },
      { k: "grant", id: 1, n: 7 },
      { k: "snapshot" },
      { k: "grant", id: 3, n: 1 },
      { k: "flush" },
    ];
    for (let crashAt = 1; crashAt <= 90; crashAt++) {
      const { out, durableSeq, finalSeq, history } = await runScenario(actions, crashAt);
      expect(out.kind, `crashAt=${crashAt}`).toBe("loaded");
      if (out.kind !== "loaded") continue;
      const seq = out.store.getRoot().meta.seq;
      expect(seq, `crashAt=${crashAt}`).toBeGreaterThanOrEqual(durableSeq);
      expect(seq).toBeLessThanOrEqual(finalSeq);
      expect(fingerprint(out.store.getRoot()), `crashAt=${crashAt}`).toBe(history.get(seq));
    }
  });
});

describe("kayıt: açılış dalları", () => {
  it("hiç dosya yoksa ilk kurulum", async () => {
    const out = await loadProfile({ storage: new MemoryStorage(), registry: createRegistry(), log: nullLog });
    expect(out.kind).toBe("fresh");
  });

  it("en yeni anlık görüntü bozuksa bir öncekine düşer ve günlükle yine en güncele ulaşır", async () => {
    const storage = new MemoryStorage();
    const registry = createRegistry();
    const store = new Store(registry, createProfile({ playerId: PID, deviceId: DID, createdAt: 1, seed: 1, contentVersion: "1.0.0", appBuild: 1, manifestHash: "core" }));
    const mgr = new SaveManager({ storage, store, wallClock: { nowMs: () => 1_790_000_000_000 }, log: nullLog, appBuild: 1 });
    await mgr.start();
    store.dispatch({ type: "economy.grant", payload: { id: IDS[0]!, n: 5, reason: "a" } });
    await mgr.snapshot();
    store.dispatch({ type: "economy.grant", payload: { id: IDS[0]!, n: 6, reason: "b" } });
    await mgr.flush();
    const newest = storage.paths().filter((p) => /slot0\/snap-/.test(p)).sort().pop()!;
    storage.corrupt(newest, 120);
    const out = await loadProfile({ storage, registry, log: nullLog });
    expect(out.kind).toBe("loaded");
    if (out.kind !== "loaded") return;
    expect(out.fellBack).toBe(true);
    expect(out.store.getRoot().meta.seq).toBe(2);
    expect(storage.paths().some((p) => p.startsWith("slot0/corrupt/"))).toBe(true);
  });

  it("tüm kayıtlar bozuksa ve cihaz daha önce kullanıldıysa kurtarma ekranı; çökme yok", async () => {
    const storage = new MemoryStorage();
    await storage.write("device/id", new Uint8Array([1]), true);
    await storage.write("slot0/snap-000000000001.mks", new Uint8Array([1, 2, 3]), true);
    const out = await loadProfile({ storage, registry: createRegistry(), log: nullLog });
    expect(out.kind).toBe("recovery");
  });
});
