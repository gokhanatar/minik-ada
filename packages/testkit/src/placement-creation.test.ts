import { createProfile, createRegistry, economyBalance, Store, validatePlacement, type ContentLookup } from "@minik/core";
import { describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/** Placing a Creation on the island (docs/14 §3.17, docs/15 §3.8): `ref = -creationId`. */

const box = (min: number[], size: number[]) => ({ min, size });
const spatial = (o: Record<string, unknown>) => ({ footprint: { w: 1, d: 1 }, visualBounds: box([-8, 0, -8], [16, 16, 16]), height: 16, placementRule: "free", layer: 2, overlapClass: "structure", cost: 1, ...o });
const BLOCK = "part.prim.block_01";
const FLAG = "part.trim.flag_01";
const WOOD = "res.raw.wood_01";
const SIKKE = "cur.soft.sikke_01";
const DEFS: Record<string, Record<string, unknown>> = {
  [BLOCK]: { ver: 1, free: true, colorChannels: 1, defaultColors: [3], tris: { lod0: 12 }, spatial: spatial({ collision: [box([-8, 0, -8], [16, 16, 16])], rotation: { step: 1, axes: "yaw" }, scaleClass: "FREE", sockets: [] }) },
  [FLAG]: { ver: 1, recipe: "rcp.part.flag_01", colorChannels: 1, defaultColors: [1], tris: { lod0: 20 }, spatial: spatial({ collision: [box([-2, 0, -2], [4, 24, 4])], rotation: { step: 15, axes: "yaw" }, scaleClass: "FIXED" }) },
  "rcp.part.flag_01": { ver: 1, station: "none", inputs: [{ id: WOOD, n: 2 }], coin: 3, output: { kind: "placeable", id: FLAG, n: 1 } },
};
const repo = loadRepoContent();
const content: ContentLookup = { get: <T>(id: string) => (DEFS[id] ?? repo.get(id)) as T | undefined, rule: <T>(name: string) => repo.rule<T>(name) };

function store(): Store {
  const root = createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1, seed: 4, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
  const s = new Store(createRegistry(), root, { dev: true, content });
  fundStore(s, 100);
  return s;
}
const must = (r: ReturnType<Store["dispatch"]>) => {
  if (!r.ok) throw new Error(`${r.code} ${r.reasons.join(",")}`);
  return r;
};
const undo = (s: Store) => s.dispatch({ type: "history.undo", payload: { stack: "island" } });
const redo = (s: Store) => s.dispatch({ type: "history.redo", payload: { stack: "island" } });

/** A finished Creation: two free blocks + one flag (2 wood + 3 Coins). */
function finished(s: Store, finish = true): number {
  must(s.dispatch({ type: "creation.create", payload: { maxParts: 40 } }));
  const c = s.getRoot().creations[s.getRoot().creations.length - 1]!.id;
  must(s.dispatch({ type: "creation.addPart", payload: { creation: c, ref: BLOCK, pos: [64, 0, 64], yaw: 0 } }));
  must(s.dispatch({ type: "creation.addPart", payload: { creation: c, ref: BLOCK, pos: [80, 0, 64], yaw: 0 } }));
  must(s.dispatch({ type: "creation.addPart", payload: { creation: c, ref: FLAG, pos: [40, 0, 64], yaw: 0 } }));
  if (finish) must(s.dispatch({ type: "creation.finish", payload: { creation: c } }));
  return c;
}

/** The first position where the Creation is valid on the island (including the fix suggestion). */
function spot(s: Store, ref: string): [number, number, number] {
  const v = validatePlacement(s.getRoot(), content, { ref, transform: { pos: [0, 0, 0], yaw: 0, scale: [4, 4, 4] } });
  if (["VALID", "WARNING", "OVERLAPPING"].includes(v.status)) return [0, 0, 0];
  const fix = v.fixes[0];
  if (!fix) throw new Error(`yer yok: ${v.status} ${v.reasons.map((r) => r.code).join(",")}`);
  return fix.transform.pos as [number, number, number];
}

describe("yaratım yerleştirme", () => {
  it("bitmiş yaratım konur: tuple ref = -id, yalnızca özel parçanın tarifi harcanır, creation.placed yayılır", () => {
    const s = store();
    const c = finished(s);
    const ref = `-${c}`;
    const wood = economyBalance(s.getRoot(), WOOD);
    const coin = economyBalance(s.getRoot(), SIKKE);
    const used = s.getRoot().islands[0]!.detail.used;
    const r = must(s.dispatch({ type: "island.placeObject", payload: { ref, pos: spot(s, ref), yaw: 0 } }));
    const o = s.getRoot().islands[0]!.objects[0]!;
    expect(o[1]).toBe(-c);
    expect(r.events.find((e) => e.type === "creation.placed")?.data).toEqual({ creation: c, uid: o[0], island: 0 });
    expect(economyBalance(s.getRoot(), WOOD)).toBe(wood - 2);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coin - 3);
    const sp = s.getRoot().creations[0]!.space!;
    expect(s.getRoot().islands[0]!.detail.used).toBe(used + sp.cost);

    // Storing refunds 100%; undo places it again and reverses the refund.
    must(s.dispatch({ type: "island.removeObjects", payload: { uids: [o[0]] } }));
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(wood);
    expect(s.getRoot().islands[0]!.detail.used).toBe(used);
    must(undo(s));
    expect(s.getRoot().islands[0]!.objects[0]).toEqual(o);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(wood - 2);
    must(undo(s));
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coin);
    must(redo(s));
    expect(s.getRoot().islands[0]!.objects[0]![0]).toBe(o[0]);
  });

  it("taslak veya bilinmeyen yaratım reddedilir; adadaki yaratım silinemez", () => {
    const s = store();
    const draft = finished(s, false);
    const d = s.dispatch({ type: "island.placeObject", payload: { ref: `-${draft}`, pos: [0, 0, 0], yaw: 0 } });
    expect(d.ok === false && d.code).toBe("creation_not_ready");
    const u = s.dispatch({ type: "island.placeObject", payload: { ref: "-999", pos: [0, 0, 0], yaw: 0 } });
    expect(u.ok === false && u.code).toBe("unknown_creation");
    must(s.dispatch({ type: "creation.finish", payload: { creation: draft } }));
    const ref = `-${draft}`;
    must(s.dispatch({ type: "island.placeObject", payload: { ref, pos: spot(s, ref), yaw: 0 } }));
    const del = s.dispatch({ type: "creation.delete", payload: { creation: draft } });
    expect(del.ok === false && del.code).toBe("in_use_island");
  });

  it("çöp kutusu ve geri getirme; taşıma; aynı yaratımın ikinci kopyası çakışma denetiminden geçer", () => {
    const s = store();
    const c = finished(s);
    const ref = `-${c}`;
    const at = spot(s, ref);
    must(s.dispatch({ type: "island.placeObject", payload: { ref, pos: at, yaw: 0 } }));
    const uid = s.getRoot().islands[0]!.objects[0]![0];
    const same = s.dispatch({ type: "island.placeObject", payload: { ref, pos: at, yaw: 0 } });
    expect(same.ok).toBe(false);
    must(s.dispatch({ type: "island.moveObjects", payload: { moves: [[uid, at[0] + 64, at[1], at[2], 0]] } }));
    const wood = economyBalance(s.getRoot(), WOOD);
    must(s.dispatch({ type: "island.removeObjects", payload: { uids: [uid], mode: "trash" } }));
    expect(economyBalance(s.getRoot(), WOOD)).toBe(wood);
    expect(s.getRoot().trash[0]!.data).toMatchObject({ ref });
    must(s.dispatch({ type: "trash.restore", payload: { uid } }));
    expect(s.getRoot().islands[0]!.objects[0]![1]).toBe(-c);
    expect(s.getRoot().idTable).not.toContain(ref);
  });
});
