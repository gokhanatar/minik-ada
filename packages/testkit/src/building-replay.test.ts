import { AS_THRESHOLDS, createProfile, createRegistry, encodePayload, loadProfile, nullLog, SaveManager, Store, toPersisted, type Command, type TxRecord } from "@minik/core";
import type { ContentDb } from "@minik/content";
import type { SaveRoot } from "@minik/schema";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";
import { MemoryStorage } from "./memory-storage";

/**
 * Save/replay determinism of the Phase 7 loop: build, upgrade, research, crafting, gather,
 * event, undo/redo. Same command log -> byte-identical save payload; loading from disk yields the same state.
 */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const profile = () => {
  const r = createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1_790_000_000_000, seed: 42, contentVersion: "1.0.0", appBuild: 1, manifestHash: "core" });
  // Keep the starter gift (first tutorial quest) from polluting balances in this scenario.
  return { ...r, idTable: ["qst.tutorial.house_01"], quests: { ...r.quests, done: [0] } };
};
const bytes = (root: SaveRoot) => Array.from(encodePayload({ ...toPersisted(root), undo: [] }), (b) => b.toString(16).padStart(2, "0")).join("");

const g = (id: string, n: number): Command => ({ type: "economy.grant", payload: { id, n, reason: "t" } });
const SCRIPT: Command[] = [
  ...["cur.soft.sikke_01", "res.raw.wood_01", "res.raw.stone_01", "res.raw.fiber_01"].map((id) => g(id, 25)),
  g("res.proc.plank_01", 5),
  g("cur.soft.sikke_01", 2000),
  { type: "building.build", payload: { id: "bld.home.house_01", pos: [0, 0, 0], yaw: 0 } },
  { type: "building.build", payload: { id: "bld.nature.garden_01", pos: [-80, 0, 0], yaw: 90 } },
  { type: "island.placeObject", payload: { ref: "deco.plant.round_tree_01", pos: [0, 0, 80], yaw: 0 } },
  { type: "island.placeObject", payload: { ref: "deco.nature.rock_01", pos: [32, 0, 80], yaw: 15 } },
  { type: "progression.markUnique", payload: { defIx: 500_000, cp: AS_THRESHOLDS[9]! } },
  { type: "building.upgrade", payload: { id: "bld.home.house_01", expectedLevel: 1 } },
  { type: "building.build", payload: { id: "bld.home.workshop_01", pos: [80, 0, 0], yaw: 0 } },
  { type: "craft.make", payload: { recipe: "rcp.process.plank_01", qty: 2 } },
  { type: "life.doActivity", payload: { uid: 1, point: "p0" } },
  { type: "life.doActivity", payload: { uid: 1, point: "p2" } },
  { type: "gather.collect", payload: { uid: 3 } },
  { type: "history.undo", payload: { stack: "island" } },
  { type: "history.redo", payload: { stack: "island" } },
  { type: "gather.collect", payload: { uid: 4 } },
  g("res.raw.wood_01", 20),
  g("res.raw.stone_01", 10),
  { type: "building.build", payload: { id: "bld.knowledge.library_01", pos: [0, 0, -80], yaw: 0 } },
  g("cur.unlock.ilham_01", 40),
  { type: "research.unlock", payload: { id: "research.arazi.yol_01" } },
  { type: "craft.make", payload: { recipe: "rcp.workshop.bench_01" } },
  { type: "history.undo", payload: { stack: "island" } },
];

function play(store: Store): { records: TxRecord[]; rejected: string[] } {
  const records: TxRecord[] = [];
  const rejected: string[] = [];
  store.onCommit((r) => records.push(r));
  for (const c of SCRIPT) {
    const r = store.dispatch(c);
    if (!r.ok) rejected.push(`${c.type}:${r.code}`);
  }
  return { records, rejected };
}

describe("kayıt ve yeniden oynatma belirleyiciliği", () => {
  it("senaryo baştan sona işler; aynı günlük yeni depoda bayt-eşit durumu üretir", () => {
    const a = new Store(createRegistry(), profile(), { dev: true, content });
    const { records, rejected } = play(a);
    expect(rejected).toEqual([]);
    const root = a.getRoot();
    expect(root.buildings.map((b) => root.idTable[b.defIx])).toEqual(["bld.home.house_01", "bld.nature.garden_01", "bld.home.workshop_01", "bld.knowledge.library_01"]);
    expect(root.research.done).toHaveLength(1);

    const b = new Store(createRegistry(), profile(), { dev: true, content });
    for (const rec of records) {
      const r = b.replay(rec);
      expect(r.ok, `seq ${rec.seq}`).toBe(true);
    }
    expect(bytes(b.getRoot())).toBe(bytes(root));
    // A second independent run is identical too (no hidden state/randomness).
    const c = new Store(createRegistry(), profile(), { dev: true, content });
    play(c);
    expect(bytes(c.getRoot())).toBe(bytes(root));
  });

  it("anlık görüntü + günlük ile diskten açılış aynı durumu verir", async () => {
    const storage = new MemoryStorage();
    const registry = createRegistry();
    const store = new Store(registry, profile(), { content });
    const mgr = new SaveManager({ storage, store, wallClock: { nowMs: () => 1_790_000_000_000 }, log: nullLog, appBuild: 1, flushRecords: 3 });
    await mgr.start();
    const half = Math.floor(SCRIPT.length / 2);
    SCRIPT.slice(0, half).forEach((c) => store.dispatch(c));
    await mgr.snapshot();
    SCRIPT.slice(half).forEach((c) => store.dispatch(c));
    await mgr.flush();
    mgr.stop();
    const out = await loadProfile({ storage, registry, log: nullLog, storeOptions: { content } });
    expect(out.kind).toBe("loaded");
    if (out.kind !== "loaded") return;
    expect(out.replayStop).toBeNull();
    expect(bytes(out.store.getRoot())).toBe(bytes(store.getRoot()));
  });
});
