import { AS_THRESHOLDS, createProfile, createRegistry, economyBalance, Store, validatePlacement, type ContentLookup } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/**
 * A building as an island object (docs/10 §3): cannot be deleted, goes to "store" (STORED = state exists, the object
 * is not on the island); level/specialization are kept; put back for free with the same uid. The placement index
 * uses the space of the building's actual level. Ready copies (docs/22 §3.1) are consumed first.
 */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const HOUSE = "bld.home.house_01";
const BENCH = "deco.seat.bench_01";
const CRATE = "deco.prop.crate_01";
const WOOD = "res.raw.wood_01";
const SIKKE = "cur.soft.sikke_01";

const must = (r: ReturnType<Store["dispatch"]>) => {
  if (!r.ok) throw new Error(`${r.code} ${r.reasons.join(",")}`);
  return r;
};
const undo = (s: Store) => s.dispatch({ type: "history.undo", payload: { stack: "island" } });
const redo = (s: Store) => s.dispatch({ type: "history.redo", payload: { stack: "island" } });
const place = (s: Store, ref: string, x: number, z: number) => s.dispatch({ type: "island.placeObject", payload: { ref, pos: [x, 0, z], yaw: 0 } });

/** House view where the L2 collision is twice as wide as L1. */
function wideStore(): Store {
  const def = content.get<{ levels: { spatial: { collision: { min: number[]; size: number[] }[] } }[] }>(HOUSE)!;
  const wide = structuredClone(def);
  wide.levels[1]!.spatial.collision = [{ min: [-63, 0, -31], size: [126, 48, 62] }];
  const view: ContentLookup = { get: <T>(id: string) => (id === HOUSE ? (wide as T) : content.get<T>(id)), rule: <T>(n: string) => content.rule<T>(n) };
  const root = createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
  const s = new Store(createRegistry(), root, { dev: true, content: view });
  fundStore(s, 400);
  must(s.dispatch({ type: "economy.grant", payload: { id: SIKKE, n: 5000, reason: "test" } }, "system"));
  return s;
}
const houseState = (s: Store) => s.getRoot().buildings.find((b) => s.getRoot().idTable[b.defIx] === HOUSE);

describe("bina saklama (STORED)", () => {
  it("kaldırma binayı saklar (çöp kutusu kipinde bile); seviye korunur; aynı uid ile geri konur; geri al", () => {
    const s = wideStore();
    must(s.dispatch({ type: "building.build", payload: { id: HOUSE, pos: [0, 0, 0], yaw: 0 } }));
    const uid = houseState(s)!.objectUid;
    const coin = economyBalance(s.getRoot(), SIKKE);
    const r = must(s.dispatch({ type: "island.removeObjects", payload: { uids: [uid], mode: "trash" } }));
    expect(r.events.find((e) => e.type === "building.stored")?.data).toEqual({ id: HOUSE, uid, island: 0 });
    expect(s.getRoot().trash).toHaveLength(0);
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
    expect(houseState(s)).toMatchObject({ objectUid: uid, level: 1 });
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coin);
    // While stored: no upgrade, no second build.
    const up = s.dispatch({ type: "building.upgrade", payload: { id: HOUSE, expectedLevel: 1 } });
    expect(up.ok === false && up.code).toBe("not_placed");
    const again = s.dispatch({ type: "building.build", payload: { id: HOUSE, pos: [80, 0, 0], yaw: 0 } });
    expect(again.ok === false && again.code).toBe("already_built");
    // Free put-back, same uid.
    const next = s.getRoot().meta.nextUid;
    must(place(s, HOUSE, -64, 0));
    expect(s.getRoot().islands[0]!.objects.map((o) => o[0])).toEqual([uid]);
    expect(s.getRoot().meta.nextUid).toBe(next);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coin);
    const twice = place(s, HOUSE, 64, 64);
    expect(twice.ok === false && twice.code).toBe("already_placed");
    must(undo(s));
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
    must(undo(s));
    expect(s.getRoot().islands[0]!.objects[0]!.slice(0, 5)).toEqual([uid, s.getRoot().idTable.indexOf(HOUSE), 0, 0, 0]);
    must(redo(s));
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
  });

  it("kurulmamış bina doğrudan konamaz", () => {
    const s = wideStore();
    const r = place(s, HOUSE, 0, 0);
    expect(r.ok === false && r.code).toBe("not_built");
  });

  it("yerleştirme indeksi binanın gerçek seviyesinin uzayını kullanır", () => {
    const s = wideStore();
    must(s.dispatch({ type: "building.build", payload: { id: HOUSE, pos: [0, 0, 0], yaw: 0 } }));
    // The L1 collision is 46 U wide: the chest at x = 48 is free.
    const crateAt = { ref: CRATE, transform: { pos: [48, 0, 0] as [number, number, number], yaw: 0, scale: [4, 4, 4] as [number, number, number] } };
    expect(["VALID", "WARNING"]).toContain(validatePlacement(s.getRoot(), content, crateAt).status);
    const need = AS_THRESHOLDS[2]! - s.getRoot().islands[0]!.cp;
    if (need > 0) must(s.dispatch({ type: "progression.markUnique", payload: { defIx: 300_000, cp: need } }, "debug"));
    must(s.dispatch({ type: "building.upgrade", payload: { id: HOUSE, expectedLevel: 1 } }));
    expect(houseState(s)!.level).toBe(2);
    const r = place(s, CRATE, 48, 0);
    expect(r.ok === false && r.code).toBe("INTERSECTING");
    // After storing and putting back, it is validated against the L2 space.
    const uid = houseState(s)!.objectUid;
    must(s.dispatch({ type: "island.removeObjects", payload: { uids: [uid] } }));
    must(place(s, CRATE, 48, 0));
    const back = place(s, HOUSE, 0, 0);
    expect(back.ok === false && back.code).toBe("INTERSECTING");
    expect(houseState(s)!.level).toBe(2);
  });
});

describe("hazır kopyalar", () => {
  const copies = (s: Store, ref: string) => s.getRoot().inventory.copies?.[String(s.getRoot().idTable.indexOf(ref))] ?? 0;

  it("kopya varsa malzeme yerine kopya tüketilir; saklayınca kopya döner; geri al simetrik", () => {
    const s = wideStore();
    must(s.dispatch({ type: "island.adjustCopies", payload: { ref: BENCH, n: 1 } }, "system"));
    const wood = economyBalance(s.getRoot(), WOOD);
    must(place(s, BENCH, 0, 0));
    const o = s.getRoot().islands[0]!.objects[0]!;
    expect(o[13] & 32).toBe(32);
    expect(copies(s, BENCH)).toBe(0);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(wood);
    // Second workbench: no copies left, the recipe applies.
    must(place(s, BENCH, 64, 0));
    expect(economyBalance(s.getRoot(), WOOD)).toBe(wood - 4);
    expect(s.getRoot().islands[0]!.objects[1]![13]).toBe(0);
    must(s.dispatch({ type: "island.removeObjects", payload: { uids: [o[0]] } }));
    expect(copies(s, BENCH)).toBe(1);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(wood - 4);
    must(undo(s));
    expect(copies(s, BENCH)).toBe(0);
    expect(s.getRoot().islands[0]!.objects[0]).toEqual(o);
    must(undo(s));
    must(undo(s));
    expect(copies(s, BENCH)).toBe(1);
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(wood);
  });

  it("çöpe atılan kopyalı nesne kopya iade etmez; geri getirilince bayrağını korur", () => {
    const s = wideStore();
    must(s.dispatch({ type: "island.adjustCopies", payload: { ref: BENCH, n: 1 } }, "system"));
    must(place(s, BENCH, 0, 0));
    const uid = s.getRoot().islands[0]!.objects[0]![0];
    must(s.dispatch({ type: "island.removeObjects", payload: { uids: [uid], mode: "trash" } }));
    expect(copies(s, BENCH)).toBe(0);
    must(s.dispatch({ type: "trash.restore", payload: { uid } }));
    expect(s.getRoot().islands[0]!.objects[0]![13]).toBe(32);
    const neg = s.dispatch({ type: "island.adjustCopies", payload: { ref: BENCH, n: -1 } });
    expect(neg.ok === false && neg.code).toBe("copy_used");
  });
});
