import { economyBalance, gatherNodes, type Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "./content-fixture";

/** Toplama ve oynadıkça yenilenme (docs/23 §3.3–3.4, docs/24 §3.8–3.9). Hiçbir şey saatle dolmaz. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const WOOD = "res.raw.wood_01";
const STONE = "res.raw.stone_01";
const FIBER = "res.raw.fiber_01";
const TREE = "deco.plant.round_tree_01";
const ROCK = "deco.nature.rock_01";

const grant = (s: Store, id: string, n: number) => {
  const r = s.dispatch({ type: "economy.grant", payload: { id, n, reason: "test" } }, "system");
  if (!r.ok) throw new Error(r.code);
};
const place = (s: Store, ref: string, x: number, z: number) => {
  const r = s.dispatch({ type: "island.placeObject", payload: { ref, pos: [x, 0, z], yaw: 0 } });
  if (!r.ok) throw new Error(`${ref}: ${r.code}`);
  return s.getRoot().meta.nextUid - 1;
};
/** Başka bir sistemin türettiği Emek Puanı (kurma, zanaat...). */
const effort = (s: Store, n: number, cat = "craft") => {
  const r = s.dispatch({ type: "gather.effort", payload: { n, cat } }, "system");
  if (!r.ok) throw new Error(r.code);
};
const collect = (s: Store, uid: number, res?: string, k = 0) => s.dispatch({ type: "gather.collect", payload: { uid, ...(res ? { res, k } : {}) } });
const charges = (s: Store, key: number | string) => s.getRoot().inventory.nodes[String(key)] ?? 0;
const acc = (s: Store, res: string) => s.getRoot().inventory.effort?.acc[res] ?? 0;

/** Malzemesi verilmiş, üzerinde doğal noktalar olan ada. */
function island(): Store {
  const s = newGameStore(content);
  for (const id of ["cur.soft.sikke_01", WOOD, FIBER, STONE]) grant(s, id, 20);
  return s;
}

describe("kaynak noktaları", () => {
  it("yeni nokta boş başlar; başka eylemlerin EP'si doldurur (6 EP = 1 odun şarjı)", () => {
    const s = island();
    const tree = place(s, TREE, 0, 80);
    const empty = collect(s, tree);
    expect(empty.ok === false && empty.code).toBe("empty");
    s.dispatch({ type: "building.build", payload: { id: "bld.home.house_01", pos: [0, 0, 0], yaw: 0 } }); // +5 EP (ağacı koymak 1 EP vermişti: 6 EP = 1 şarj)
    expect(charges(s, tree)).toBe(1);
    expect(acc(s, WOOD)).toBe(0);
    s.dispatch({ type: "building.build", payload: { id: "bld.nature.garden_01", pos: [-80, 0, 0], yaw: 0 } }); // +5 EP
    expect(charges(s, tree)).toBe(1);
    expect(acc(s, WOOD)).toBe(5);
    const wood = economyBalance(s.getRoot(), WOOD);
    expect(collect(s, tree).ok).toBe(true);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(wood + 1);
    expect(charges(s, tree)).toBe(0);
  });

  it("toplama kendi türünü yenilemez, diğer türleri yeniler", () => {
    const s = island();
    const tree = place(s, TREE, 0, 80);
    const rock = place(s, ROCK, 32, 80);
    effort(s, 24); // her iki noktaya 4 şarj
    expect(charges(s, tree)).toBe(4);
    expect(charges(s, rock)).toBe(4);
    const woodAcc = acc(s, WOOD);
    const stoneAcc = acc(s, STONE);
    expect(collect(s, tree).ok).toBe(true);
    expect(acc(s, WOOD)).toBe(woodAcc);
    expect(acc(s, STONE)).toBe(Math.min(6, stoneAcc + 1)); // kaya dolu: en çok 1 şarj bekletilir
    expect(s.getRoot().inventory.effort!.total).toBe(27);
  });

  it("şarj en boş noktaya gider; eşitlikte küçük uid; dolu noktaya yazılmaz", () => {
    const s = island();
    const a = place(s, TREE, 0, 80);
    const b = place(s, TREE, 32, 80);
    effort(s, 6);
    expect([charges(s, a), charges(s, b)]).toEqual([1, 0]);
    effort(s, 6);
    expect([charges(s, a), charges(s, b)]).toEqual([1, 1]);
    effort(s, 60);
    expect([charges(s, a), charges(s, b)]).toEqual([4, 4]);
    expect(acc(s, WOOD)).toBe(6); // birikim yok: en çok 1 bekleyen şarj
  });

  it("depo tavanı: tavandayken toplama başlamaz, şarj harcanmaz; iade tavanı aşabilir", () => {
    const s = island();
    const tree = place(s, TREE, 0, 80);
    effort(s, 12);
    grant(s, WOOD, 30 - economyBalance(s.getRoot(), WOOD)); // Depo yok: yaygın ham tavanı 30
    const full = collect(s, tree);
    expect(full.ok === false && full.code).toBe("storage_full");
    expect(charges(s, tree)).toBe(2);
    // İade tavanı aşar (docs/24 §3.9-2): bank 4 odun harcar, kaldırınca 4 döner.
    place(s, "deco.seat.bench_01", -48, 80);
    grant(s, WOOD, 4);
    const bench = s.getRoot().islands[0]!.objects.find((o) => s.getRoot().idTable[o[1]] === "deco.seat.bench_01")!;
    expect(s.dispatch({ type: "island.removeObjects", payload: { uids: [bench[0]] } }).ok).toBe(true);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(34);
    expect(collect(s, tree).ok).toBe(false);
  });

  it("bina noktaları: Bahçe lif yatakları (uid#kaynak#k)", () => {
    const s = island();
    expect(s.dispatch({ type: "building.build", payload: { id: "bld.nature.garden_01", pos: [-80, 0, 0], yaw: 0 } }).ok).toBe(true);
    const nodes = gatherNodes(s.getRoot(), content);
    expect(nodes.map((n) => n.res)).toEqual([FIBER, FIBER, FIBER]);
    const uid = nodes[0]!.uid;
    effort(s, 18);
    expect(nodes.map((n) => charges(s, n.key))).toEqual([1, 1, 1]);
    const fiber = economyBalance(s.getRoot(), FIBER);
    expect(collect(s, uid, FIBER, 2).ok).toBe(true);
    expect(economyBalance(s.getRoot(), FIBER)).toBe(fiber + 1);
    expect(charges(s, `${uid}#${FIBER}#2`)).toBe(0);
    expect(collect(s, uid, FIBER, 7).ok).toBe(false);
    expect(collect(s, uid).ok).toBe(false); // bina noktası tür/yuva ister
  });

  it("geri al: stok -verim, şarj +1, EP ve yenilenme birikimi geri", () => {
    const s = island();
    const tree = place(s, TREE, 0, 80);
    place(s, ROCK, 32, 80);
    effort(s, 6);
    const before = { wood: economyBalance(s.getRoot(), WOOD), c: charges(s, tree), effort: s.getRoot().inventory.effort, nodes: s.getRoot().inventory.nodes };
    expect(collect(s, tree).ok).toBe(true);
    expect(s.dispatch({ type: "history.undo", payload: { stack: "island" } }).ok).toBe(true);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(before.wood);
    expect(charges(s, tree)).toBe(before.c);
    expect(s.getRoot().inventory.effort).toEqual(before.effort);
    expect(s.getRoot().inventory.nodes).toEqual(before.nodes);
  });

  it("yalnızca toplama döngüsü söner (docs/24 §3.8 yakınsama)", () => {
    const s = island();
    s.dispatch({ type: "building.build", payload: { id: "bld.nature.garden_01", pos: [-80, 0, 0], yaw: 0 } });
    place(s, TREE, 0, 80);
    place(s, ROCK, 32, 80);
    effort(s, 200);
    // Stok tavana takılmasın diye her toplamadan sonra stok harcanır (ayrı, EP vermeyen işlem).
    const nodes = gatherNodes(s.getRoot(), content);
    const start = nodes.reduce((n, x) => n + charges(s, x.key), 0);
    let taken = 0;
    for (let guard = 0; guard < 1000; guard++) {
      const n = nodes.find((x) => charges(s, x.key) > 0);
      if (!n) break;
      const r = collect(s, n.uid, n.key.includes("#") ? n.res : undefined, n.key.includes("#") ? Number(n.key.split("#")[2]) : 0);
      expect(r.ok).toBe(true);
      s.dispatch({ type: "economy.spend", payload: { id: n.res, n: 1, reason: "test" } }, "system");
      taken++;
    }
    expect(nodes.every((x) => charges(s, x.key) === 0)).toBe(true);
    expect(taken).toBeLessThanOrEqual(Math.ceil(start * 3.6));
  });
});
