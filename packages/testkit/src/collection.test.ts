import type { ContentDb } from "@minik/content";
import { AS_THRESHOLDS, collection, createProfile, createRegistry, economyBalance, Store, type Command, type Ctx, type TxRecord } from "@minik/core";
import { SaveRoot } from "@minik/schema";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/** Island Notebook (docs/26): marking reaction, page reward, undo, replay, achievements. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const PEARL = "cur.premium.inci_01";
const SIKKE = "cur.soft.sikke_01";
const FOUNDING = "col.building.founding_01";
const MATERIALS = "col.material.materials_01";
const GARDEN_FURN = "col.furniture.garden_01";
const DRAFT = "col.recipe.handcraft_01";
const PLACER = "ach.decor.placer_01";

const pearls = (s: Store) => {
  const r = s.getRoot();
  return r.wallet.currencies[String(r.idTable.indexOf(PEARL))] ?? 0;
};
const cp = (s: Store) => s.getRoot().islands[0]!.cp;
const found = (s: Store, id: string) => {
  const r = s.getRoot();
  return (r.collections.found ?? []).includes(r.idTable.indexOf(id));
};
const ok = (s: Store, type: string, payload: unknown, origin: "player" | "system" | "debug" = "player") => {
  const r = s.dispatch({ type, payload }, origin);
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};
const place = (s: Store, ref: string, x: number, z: number) => s.dispatch({ type: "island.placeObject", payload: { ref, pos: [x, 0, z], yaw: 0 } });
const progress = (s: Store, page: string) => collection.pageProgress(s.getRoot(), content, page)!;
let synthetic = 200_000;
const reachAs = (s: Store, as: number) => {
  const need = AS_THRESHOLDS[as]! - cp(s);
  if (need > 0) ok(s, "progression.markUnique", { defIx: synthetic++, cp: need }, "debug");
};
const fundAll = (s: Store) => {
  fundStore(s, 400);
  for (const id of ["res.proc.plank_01", "res.proc.brick_01", "res.proc.cloth_01", "res.proc.glass_01"]) ok(s, "economy.grant", { id, n: 100, reason: "test" }, "system");
  ok(s, "economy.grant", { id: SIKKE, n: 20_000, reason: "test" }, "system");
};
/** The four buildings of the founding page (docs/26 §3.4 #27). */
const buildFounding = (s: Store) => {
  ok(s, "building.build", { id: "bld.home.house_01", pos: [0, 0, 0], yaw: 0 });
  ok(s, "building.build", { id: "bld.nature.garden_01", pos: [-80, 0, 0], yaw: 0 });
  reachAs(s, 4);
  ok(s, "building.build", { id: "bld.home.workshop_01", pos: [80, 0, 0], yaw: 0 });
  ok(s, "building.build", { id: "bld.home.storage_01", pos: [0, 0, -80], yaw: 0 });
};

describe("Ada Defteri içeriği", () => {
  it("sayfalar ve başarımlar derlenir; ödüllü sayfa 60 CP + İnci, taslak ödülsüz; sayaçların kaynağı var", () => {
    const pages = content.withPrefix("col");
    expect(pages.length).toBeGreaterThanOrEqual(10);
    for (const id of pages) {
      const d = content.get<{ frozen: boolean; rewards: { kind: string; n?: number; id?: string }[]; dynamic?: string }>(id)!;
      if (!d.frozen || d.dynamic) expect(d.rewards, id).toEqual([]);
      else {
        expect(d.rewards.find((r) => r.kind === "cp")?.n, id).toBe(60);
        expect(d.rewards.find((r) => r.kind === "currency")?.id, id).toBe(PEARL);
      }
    }
    for (const id of content.withPrefix("ach")) {
      const a = content.get<{ counter: { type: string; distinct: boolean } }>(id)!;
      expect(collection.SUPPORTED_COUNTERS.has(`${a.counter.type}:${a.counter.distinct}`), id).toBe(true);
    }
  });

  it("bugünkü bütün dekor aileleri (kökler), 16 bina ve 10 malzeme tam bir sayfada; seçenekler ailenin girdisidir", () => {
    const owner = new Map<string, string[]>();
    for (const id of content.withPrefix("col")) {
      for (const e of content.get<{ entries: { ref: string }[] }>(id)!.entries) owner.set(e.ref, [...(owner.get(e.ref) ?? []), id]);
    }
    const isVariant = (id: string) => !!content.get<{ variantOf?: string }>(id)?.variantOf;
    for (const id of [...content.withPrefix("deco"), ...content.withPrefix("bld"), ...content.withPrefix("res")]) {
      if (isVariant(id)) expect(owner.get(id), id).toBeUndefined();
      else expect(owner.get(id), id).toHaveLength(1);
    }
  });

  it("seçenek yerleştirmek ailenin girdisini işaretler, CP vermez, seçenek kimliği işaretlenmez", () => {
    const s = newGameStore(content);
    fundStore(s);
    const variant = content.withPrefix("deco").find((id) => content.get<{ variantOf?: string }>(id)?.variantOf === "deco.seat.chair_01")!;
    expect(variant).toBeDefined();
    const cp0 = cp(s);
    expect(place(s, variant, 0, 0).ok).toBe(true);
    expect(found(s, "deco.seat.chair_01")).toBe(true);
    expect(found(s, variant)).toBe(false);
    expect(cp(s)).toBe(cp0);
  });
});

describe("işaretleme ve sayfa ödülü", () => {
  it("yerleştir -> girdi işlenir; taslak sayfa ilerler ama alınamaz", () => {
    const s = newGameStore(content);
    fundStore(s);
    expect(found(s, "deco.seat.bench_01")).toBe(false);
    expect(place(s, "deco.seat.bench_01", 0, 0).ok).toBe(true);
    expect(found(s, "deco.seat.bench_01")).toBe(true);
    expect(progress(s, GARDEN_FURN)).toMatchObject({ found: 1, total: 12, complete: false, claimable: false });
    place(s, "deco.seat.chair_01", -64, -64);
    place(s, "deco.table.table_01", 64, -64);
    place(s, "deco.prop.umbrella_01", -64, 64);
    expect(progress(s, GARDEN_FURN)).toMatchObject({ found: 4, complete: false, claimable: false });
    const inc = s.dispatch({ type: "collection.claimPage", payload: { page: GARDEN_FURN } });
    expect(inc.ok === false && inc.code).toBe("incomplete");
    // A draft page (entries not finalized yet) progresses but cannot be claimed: all 1.0 pages are frozen, so a copy is turned into a draft.
    const draftContent = loadRepoContent();
    draftContent.get<{ frozen: boolean }>(DRAFT)!.frozen = false;
    const d = newGameStore(draftContent);
    expect(collection.pageProgress(d.getRoot(), draftContent, DRAFT)).toMatchObject({ found: 0, claimable: false });
    const r = d.dispatch({ type: "collection.claimPage", payload: { page: DRAFT } });
    expect(r.ok === false && r.code).toBe("draft_page");
  });

  it("binalar kurulur -> Kuruluş tamam -> rozet -> claim: +60 CP, +2 İnci; tekrar claim reddedilir ve iz bırakmaz", () => {
    const s = newGameStore(content);
    fundAll(s);
    ok(s, "building.build", { id: "bld.home.house_01", pos: [0, 0, 0], yaw: 0 });
    const early = s.dispatch({ type: "collection.claimPage", payload: { page: FOUNDING } });
    expect(early.ok === false && early.code).toBe("incomplete");
    const before = collection.ledgerBadge(s.getRoot(), content).pages; // fundAll has already filled the Materials page
    ok(s, "building.build", { id: "bld.nature.garden_01", pos: [-80, 0, 0], yaw: 0 });
    reachAs(s, 4);
    ok(s, "building.build", { id: "bld.home.workshop_01", pos: [80, 0, 0], yaw: 0 });
    ok(s, "building.build", { id: "bld.home.storage_01", pos: [0, 0, -80], yaw: 0 });
    expect(progress(s, FOUNDING)).toMatchObject({ found: 4, total: 4, complete: true, claimable: true });
    const badge = collection.ledgerBadge(s.getRoot(), content);
    expect(badge.dot).toBe(true);
    expect(badge.pages).toBe(before + 1);

    const cp0 = cp(s);
    const p0 = pearls(s);
    const rng0 = s.getRoot().meta.rng.counter;
    const undo0 = s.getRoot().undo.length;
    const res = ok(s, "collection.claimPage", { page: FOUNDING });
    expect(res.events.map((e) => e.type)).toContain("collection.pageClaimed");
    expect(cp(s)).toBe(cp0 + 60);
    expect(pearls(s)).toBe(p0 + 2);
    expect(s.getRoot().meta.rng.counter).toBe(rng0); // no gambling: RNG is not called (docs/26 §6.5)
    expect(s.getRoot().undo).toHaveLength(undo0); // a reward does not go onto the undo stack
    expect(s.getRoot().wallet.ledger.at(-1)).toMatchObject({ kind: "earn", n: 2, reason: "collection.page" });
    expect(progress(s, FOUNDING)).toMatchObject({ claimed: true, claimable: false });
    expect(collection.ledgerBadge(s.getRoot(), content).pages).toBe(badge.pages - 1);

    const st = s.getState();
    const again = s.dispatch({ type: "collection.claimPage", payload: { page: FOUNDING } });
    expect(again.ok === false && again.code).toBe("already_claimed");
    expect(s.getState()).toBe(st);
    expect(SaveRoot.safeParse(s.getRoot()).success).toBe(true);
  });

  it("malzeme stoğa ilk kez girince işlenir; Malzemeler sayfası alınır", () => {
    const s = newGameStore(content);
    fundAll(s);
    expect(progress(s, MATERIALS)).toMatchObject({ found: 10, complete: true, claimable: true });
    const p0 = pearls(s);
    ok(s, "collection.claimPage", { page: MATERIALS });
    expect(pearls(s)).toBe(p0 + 2);
  });

  it("bilinmeyen ve dinamik sayfa alınamaz", () => {
    const s = newGameStore(content);
    const a = s.dispatch({ type: "collection.claimPage", payload: { page: "col.decor.nothing_01" } });
    expect(a.ok === false && a.code).toBe("unknown_page");
    const b = s.dispatch({ type: "collection.claimPage", payload: { page: "col.creation.portfolio_01" } });
    expect(b.ok === false && b.code).toBe("not_claimable");
  });
});

describe("geri al", () => {
  it("yerleştirmeyi geri al işareti de geri alır; yinele geri getirir; kaldırma işareti silmez", () => {
    const s = newGameStore(content);
    fundStore(s);
    place(s, "deco.water.well_01", 0, 0);
    expect(found(s, "deco.water.well_01")).toBe(true);
    ok(s, "history.undo", { stack: "island" });
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
    expect(found(s, "deco.water.well_01")).toBe(false);
    ok(s, "history.redo", { stack: "island" });
    expect(found(s, "deco.water.well_01")).toBe(true);
    const uid = s.getRoot().islands[0]!.objects[0]![0];
    ok(s, "island.removeObjects", { uids: [uid] });
    expect(found(s, "deco.water.well_01")).toBe(true); // docs/26 §3.2-1
  });

  it("ödülü alınmış sayfanın girdisi geri alda işli kalır (tamamlanan sayfa tamamlanmış kalır)", () => {
    const s = newGameStore(content);
    fundStore(s, 400);
    for (const id of ["res.proc.plank_01", "res.proc.brick_01", "res.proc.cloth_01"]) ok(s, "economy.grant", { id, n: 5, reason: "test" }, "system");
    expect(progress(s, MATERIALS).found).toBe(9);
    ok(s, "economy.grant", { id: "res.proc.glass_01", n: 5, reason: "test" });
    ok(s, "collection.claimPage", { page: MATERIALS });
    ok(s, "history.undo", { stack: "island" });
    expect(economyBalance(s.getRoot(), "res.proc.glass_01")).toBe(0);
    expect(found(s, "res.proc.glass_01")).toBe(true);
    expect(progress(s, MATERIALS)).toMatchObject({ complete: true, claimed: true });
  });
});

describe("yeniden oynatma", () => {
  const SCRIPT: Command[] = [
    ...["res.raw.wood_01", "res.raw.stone_01", "res.raw.fiber_01", "res.raw.clay_01", "res.raw.metal_01", "res.raw.crystal_01", "res.proc.plank_01", "res.proc.brick_01", "res.proc.cloth_01", "res.proc.glass_01"].map(
      (id): Command => ({ type: "economy.grant", payload: { id, n: 200, reason: "test" } }),
    ),
    { type: "economy.grant", payload: { id: SIKKE, n: 20_000, reason: "test" } },
    { type: "island.placeObject", payload: { ref: "deco.seat.bench_01", pos: [-96, 0, 96], yaw: 0 } },
    { type: "island.placeObject", payload: { ref: "deco.water.well_01", pos: [96, 0, 96], yaw: 0 } },
    { type: "history.undo", payload: { stack: "island" } },
    { type: "history.redo", payload: { stack: "island" } },
    { type: "building.build", payload: { id: "bld.home.house_01", pos: [0, 0, 0], yaw: 0 } },
    { type: "building.build", payload: { id: "bld.nature.garden_01", pos: [-80, 0, 0], yaw: 0 } },
    { type: "progression.markUnique", payload: { defIx: 900_000, cp: 2000 } },
    { type: "building.build", payload: { id: "bld.home.workshop_01", pos: [80, 0, 0], yaw: 0 } },
    { type: "building.build", payload: { id: "bld.home.storage_01", pos: [0, 0, -80], yaw: 0 } },
    { type: "collection.claimPage", payload: { page: FOUNDING } },
    { type: "collection.claimPage", payload: { page: MATERIALS } },
    { type: "craft.make", payload: { recipe: "rcp.workshop.bench_01" } },
  ];
  const profile = () => createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1_790_000_000_000, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "test" });

  it("günlükte yalnızca kök komut; tepkiler yeniden üretilir ve durum bayt-eşit çıkar", () => {
    const a = new Store(createRegistry(), profile(), { dev: true, content });
    const records: TxRecord[] = [];
    a.onCommit((r) => records.push(r));
    for (const c of SCRIPT) {
      const r = a.dispatch(c);
      expect(r.ok, `${c.type} ${r.ok ? "" : r.code}`).toBe(true);
    }
    for (const r of records) expect(r.commands.every((c) => !c.type.startsWith("collection.") || c.type.startsWith("collection.claim"))).toBe(true);
    const root = a.getRoot();
    expect(root.collections.pagesClaimed).toHaveLength(2);
    expect(found(a, "rcp.workshop.bench_01")).toBe(true);

    const b = new Store(createRegistry(), profile(), { dev: true, content });
    for (const rec of records) expect(b.replay(rec).ok, `seq ${rec.seq}`).toBe(true);
    expect(JSON.stringify(b.getRoot())).toBe(JSON.stringify(root));
  });
});

describe("başarımlar", () => {
  it("Yerleştirici: 10 farklı dekor -> kademe 1 -> +1 İnci; eşik altı reddedilir; aynı dekorun kopyası sayılmaz", () => {
    const s = newGameStore(content);
    fundAll(s);
    // Water decor (bridge, water lily) cannot go on a land cell; count only land decor.
    const decos = content.withPrefix("deco").filter((id) => content.get<{ spatial: { placementRule: string } }>(id)!.spatial.placementRule !== "water");
    const spots: [number, number][] = [];
    for (let x = -104; x <= 104; x += 52) for (let z = -104; z <= 104; z += 52) spots.push([x, z]);
    const first = decos[0]!;
    expect(place(s, first, spots[0]![0], spots[0]![1]).ok).toBe(true);
    expect(place(s, first, spots[1]![0], spots[1]![1]).ok).toBe(true);
    expect(collection.achievementProgress(s.getRoot(), content, PLACER)).toMatchObject({ count: 1, reached: 0, next: 10 });
    const no = s.dispatch({ type: "collection.claimAchievement", payload: { id: PLACER } });
    expect(no.ok === false && no.code).toBe("not_reached");

    let spot = 2;
    for (const id of decos.slice(1)) {
      if (collection.achievementProgress(s.getRoot(), content, PLACER)!.count >= 10) break;
      while (spot < spots.length && !place(s, id, spots[spot]![0], spots[spot]![1]).ok) spot++;
      spot++;
    }
    expect(collection.achievementProgress(s.getRoot(), content, PLACER)).toMatchObject({ count: 10, reached: 1, claimed: 0 });
    expect(collection.ledgerBadge(s.getRoot(), content).achievements).toBeGreaterThanOrEqual(1);
    const p0 = pearls(s);
    ok(s, "collection.claimAchievement", { id: PLACER });
    expect(pearls(s)).toBe(p0 + 1);
    expect(collection.achievementProgress(s.getRoot(), content, PLACER)).toMatchObject({ claimed: 1, next: 30 });
    const twice = s.dispatch({ type: "collection.claimAchievement", payload: { id: PLACER } });
    expect(twice.ok === false && twice.code).toBe("not_reached");
  });

  it("Zanaatkar: farklı tarif üretimi işlenir", () => {
    const s = newGameStore(content);
    fundAll(s);
    buildFounding(s);
    ok(s, "craft.make", { recipe: "rcp.workshop.bench_01" });
    expect(collection.achievementProgress(s.getRoot(), content, "ach.craft.crafter_01")!.count).toBe(1);
    expect(progress(s, "col.recipe.handcraft_01").found).toBe(1);
  });
});

describe("portfolyo ve sayaçlar", () => {
  it("yaratım olayları portfolyoyu günceller; silme sayacı düşürmez; damgalar", () => {
    const s = newGameStore(content);
    const ctx = { content } as unknown as Ctx;
    const cmds = collection.collectionReaction(s.getRoot(), [{ type: "creation.finished", data: { uid: 7 } }], ctx);
    expect(cmds).toEqual([{ type: "collection.portfolio", payload: { op: "add", uid: 7, finished: 1 } }]);
    for (const c of cmds) ok(s, c.type, c.payload, "system");
    expect(collection.portfolio(s.getRoot())).toEqual({ uids: [7], finished: 1, stamps: [1] });
    for (const c of collection.collectionReaction(s.getRoot(), [{ type: "creation.deleted", data: { uid: 7 } }], ctx)) ok(s, c.type, c.payload, "system");
    expect(collection.portfolio(s.getRoot())).toEqual({ uids: [], finished: 1, stamps: [1] });
    ok(s, "history.undo", { stack: "island" });
    expect(collection.portfolio(s.getRoot()).uids).toEqual([7]);
  });

  it("tamamlanan ziyaretçi isteği İyi Komşu sayacını artırır", () => {
    const s = newGameStore(content);
    const ctx = { content } as unknown as Ctx;
    const cmds = collection.collectionReaction(s.getRoot(), [{ type: "npc.requestCompleted", data: { npc: "x" } }, { type: "npc.requestCompleted", data: { npc: "y" } }], ctx);
    expect(cmds).toEqual([{ type: "collection.count", payload: { key: "npc_request_done", n: 2 } }]);
    for (const c of cmds) ok(s, c.type, c.payload, "system");
    expect(collection.achievementProgress(s.getRoot(), content, "ach.social.neighbor_01")!.count).toBe(2);
    const neg = s.dispatch({ type: "collection.count", payload: { key: "npc_request_done", n: -3 } });
    expect(neg.ok === false && neg.code).toBe("negative_counter");
  });

  it("içerikte olmayan kimlik ve girdi olmayan önek işaretlenmez; boş dal geçerli kayıttır", () => {
    const s = newGameStore(content);
    const ctx = { content } as unknown as Ctx;
    const cmds = collection.collectionReaction(
      s.getRoot(),
      [
        { type: "island.objectPlaced", data: { ref: "deco.ghost.none_01" } },
        { type: "economy.granted", data: { id: SIKKE, n: 5 } },
        { type: "island.objectPlaced", data: { ref: "deco.seat.bench_01" } },
        { type: "economy.granted", data: { id: "res.raw.wood_01", n: 5 } },
        { type: "island.objectPlaced", data: { ref: "deco.seat.bench_01" } },
      ],
      ctx,
    );
    expect(cmds).toEqual([{ type: "collection.mark", payload: { ids: ["deco.seat.bench_01", "res.raw.wood_01"] } }]);
    expect(SaveRoot.safeParse(s.getRoot()).success).toBe(true);
    expect(s.getRoot().collections).toEqual({});
  });
});
