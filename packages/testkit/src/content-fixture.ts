import { ContentDb, type ContentPack } from "@minik/content";
import { buildContent } from "@minik/content/compiler";
import { createProfile, createRegistry, Store, type StoreOptions } from "@minik/core";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Depodaki gerçek içerikten (packages/content/defs) ContentDb; testler için. */
export function loadRepoContent(): ContentDb {
  const here = dirname(fileURLToPath(import.meta.url));
  const res = buildContent(join(here, "..", "..", "content", "defs"), "1.0.0");
  if (!res.ok || !res.output) throw new Error(`içerik derlenemedi: ${res.issues.map((i) => i.message).join("; ")}`);
  return new ContentDb(Object.values(res.output.packs) as ContentPack[]);
}

export const TEST_PLAYER = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";
export const TEST_DEVICE = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

/** Yeni oyuncu profili, olduğu gibi (başlangıç hediyesi ilk görevle gelir). */
export function newFreshStore(content: ContentDb, opts: StoreOptions = {}): Store {
  return newStoreFrom(content, opts, false);
}

/**
 * Sistem testleri için nötr profil: ilk öğretici görevi (başlangıç hediyesi) bitmiş sayılır; bakiyeler 0 kalır.
 * Ekonomi döngüsü testi hediyeyi `newFreshStore` ile görür.
 */
export function newGameStore(content: ContentDb, opts: StoreOptions = {}): Store {
  return newStoreFrom(content, opts, true);
}

function newStoreFrom(content: ContentDb, opts: StoreOptions, skipStartGift: boolean): Store {
  let root = createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1_790_000_000_000, seed: 11, contentVersion: "1.0.0", appBuild: 1, manifestHash: "test" });
  if (skipStartGift) root = { ...root, idTable: ["qst.tutorial.house_01"], quests: { ...root.quests, done: [0] } };
  return new Store(createRegistry(), root, { dev: true, content, ...opts });
}

/** Bol malzeme ve Sikke (yerleştirme testleri ekonomiyle uğraşmasın). */
export function fundStore(store: Store, n = 500): void {
  for (const id of ["cur.soft.sikke_01", "res.raw.wood_01", "res.raw.stone_01", "res.raw.fiber_01", "res.raw.clay_01", "res.raw.metal_01", "res.raw.crystal_01"]) {
    const r = store.dispatch({ type: "economy.grant", payload: { id, n, reason: "test" } }, "system");
    if (!r.ok) throw new Error(r.code);
  }
}
