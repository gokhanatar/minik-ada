import { AS_THRESHOLDS, economyBalance, ilhamCap, type Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

/** Life (docs/12 §3.5–3.7, docs/24 §3.6): activity -> Inspiration (capped) + Affinity XP; freshness charge. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const ILHAM = "cur.unlock.ilham_01";
const HOUSE = "bld.home.house_01";

const grant = (s: Store, id: string, n: number) => {
  const r = s.dispatch({ type: "economy.grant", payload: { id, n, reason: "test" } }, "system");
  if (!r.ok) throw new Error(r.code);
};
const reachAs = (s: Store, as: number) => {
  const need = AS_THRESHOLDS[as]! - s.getRoot().islands[0]!.cp;
  if (need > 0) s.dispatch({ type: "progression.markUnique", payload: { defIx: 300_000 + as, cp: need } }, "debug");
};
const ilham = (s: Store) => economyBalance(s.getRoot(), ILHAM);
const aff = (s: Store, a: string) => (s.getRoot().character.affinities as Record<string, { level: number; xp: number }> | undefined)?.[a];
const act = (s: Store, uid: number, point: string) => s.dispatch({ type: "life.doActivity", payload: { uid, point } });

/** An island with a House built: p0 wardrobe (artist), p1 sleep, p2 sitting. */
function withHouse(): { s: Store; uid: number } {
  const s = newGameStore(content);
  const r = s.dispatch({ type: "building.build", payload: { id: HOUSE, pos: [0, 0, 0], yaw: 0 } });
  if (!r.ok) throw new Error(r.code);
  return { s, uid: s.getRoot().buildings[0]!.objectUid };
}

describe("yaşam etkinlikleri", () => {
  it("etkileşim noktasında etkinlik İlham ve Eğilim XP verir; EP 2", () => {
    const { s, uid } = withHouse();
    const ep = s.getRoot().inventory.effort!.total;
    expect(act(s, uid, "p0").ok).toBe(true);
    expect(ilham(s)).toBe(4); // 4 + floor(level / 3)
    expect(aff(s, "artist")).toEqual({ level: 1, xp: 10 });
    expect(s.getRoot().inventory.inspire!.charges).toBe(5);
    expect(s.getRoot().inventory.effort!.total).toBe(ep + 2);
  });

  it("aynı nokta art arda: İlham yarıya iner, EP yok; XP tam; seviye atlama olayı", () => {
    const { s, uid } = withHouse();
    const seen: unknown[] = [];
    s.events.subscribe((e) => {
      if (e.type === "life.affinityLevelUp") seen.push(e.data);
    });
    act(s, uid, "p0");
    const ep = s.getRoot().inventory.effort!.total;
    expect(act(s, uid, "p0").ok).toBe(true);
    expect(ilham(s)).toBe(4 + 2);
    expect(s.getRoot().inventory.effort!.total).toBe(ep);
    expect(aff(s, "artist")).toEqual({ level: 2, xp: 20 });
    expect(seen).toEqual([{ affinity: "artist", level: 2 }]);
  });

  it("tazelik: 6 şarj biter, etkinlik yine XP verir ama İlham vermez; etkinlik dışı 10 EP bir şarj doldurur", () => {
    const { s, uid } = withHouse();
    for (let i = 0; i < 6; i++) act(s, uid, i % 2 ? "p2" : "p0");
    const after6 = ilham(s);
    expect(s.getRoot().inventory.inspire!.charges).toBe(0);
    const xp = aff(s, "artist")!.xp;
    act(s, uid, "p0");
    expect(ilham(s)).toBe(after6);
    expect(aff(s, "artist")!.xp).toBe(xp + 10);
    // Activities' own EP does not fill charges; actions like crafting/building do.
    s.dispatch({ type: "gather.effort", payload: { n: 10, cat: "craft" } }, "system");
    act(s, uid, "p2");
    expect(ilham(s)).toBe(after6 + 4);
  });

  it("İlham tavanı 100; Kütüphane L1 ile 120; tavandayken şarj harcanmaz", () => {
    const { s, uid } = withHouse();
    expect(ilhamCap(s.getRoot(), content)).toBe(100);
    grant(s, ILHAM, 98);
    act(s, uid, "p0");
    expect(ilham(s)).toBe(100);
    const charges = s.getRoot().inventory.inspire!.charges;
    act(s, uid, "p2");
    expect(ilham(s)).toBe(100);
    expect(s.getRoot().inventory.inspire!.charges).toBe(charges);
    reachAs(s, 6);
    for (const [id, n] of [["cur.soft.sikke_01", 400], ["res.raw.wood_01", 12], ["res.raw.stone_01", 8]] as const) grant(s, id, n);
    expect(s.dispatch({ type: "building.build", payload: { id: "bld.knowledge.library_01", pos: [0, 0, -80], yaw: 0 } }).ok).toBe(true);
    expect(ilhamCap(s.getRoot(), content)).toBe(120);
    act(s, uid, "p0");
    expect(ilham(s)).toBe(104);
  });

  it("geçersiz nokta ve oyuncuya ait olmayan nokta reddedilir", () => {
    const { s, uid } = withHouse();
    const none = act(s, uid, "p9");
    expect(none.ok === false && none.code).toBe("no_point");
    reachAs(s, 11);
    for (const [id, n] of [["cur.soft.sikke_01", 1100], ["res.raw.wood_01", 14], ["res.raw.fiber_01", 10]] as const) grant(s, id, n);
    expect(s.dispatch({ type: "building.build", payload: { id: "bld.nature.pet_corner_01", pos: [-80, 0, 0], yaw: 0 } }).ok).toBe(true);
    const pet = s.getRoot().buildings[1]!.objectUid;
    const r = act(s, pet, "p1");
    expect(r.ok === false && r.code).toBe("not_for_player");
    expect(act(s, pet, "p0").ok).toBe(true);
    expect(aff(s, "curious")!.xp).toBe(10);
  });

  it("geri al: İlham, XP, tazelik ve EP geri döner", () => {
    const { s, uid } = withHouse();
    act(s, uid, "p0");
    const before = { ilham: ilham(s), aff: s.getRoot().character.affinities, inspire: s.getRoot().inventory.inspire, effort: s.getRoot().inventory.effort };
    act(s, uid, "p2");
    act(s, uid, "p0");
    expect(s.dispatch({ type: "history.undo", payload: { stack: "island" } }).ok).toBe(true);
    expect(s.dispatch({ type: "history.undo", payload: { stack: "island" } }).ok).toBe(true);
    expect(ilham(s)).toBe(before.ilham);
    expect(s.getRoot().character.affinities).toEqual(before.aff);
    expect(s.getRoot().inventory.inspire).toEqual(before.inspire);
    expect(s.getRoot().inventory.effort).toEqual(before.effort);
  });
});

describe("depo binası: storage_view", () => {
  it("bld_look noktası etkinliği tanımlı: ödül (Eğilim XP) verir, reddedilmez", () => {
    const s = newGameStore(content);
    fundStore(s);
    reachAs(s, 4);
    const r = s.dispatch({ type: "building.build", payload: { id: "bld.home.storage_01", pos: [0, 0, 0], yaw: 0 } });
    if (!r.ok) throw new Error(r.code);
    const uid = s.getRoot().buildings[0]!.objectUid;
    const a = act(s, uid, "look_1");
    expect(a.ok).toBe(true);
    expect(aff(s, "collector")!.xp).toBe(10);
  });
});
