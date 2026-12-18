import type { ContentDb } from "@minik/content";
import { createProfile, createRegistry, economyBalance, internId, npc, Store } from "@minik/core";
import { Npc, SaveRoot, type NpcState } from "@minik/schema";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const CAFE = "bld.community.cafe_01";
const LIB = "bld.knowledge.library_01";
const HUT = "bld.home.master_hut_01";
const LALE = "npc.resident.cook_01";
const SELIN = "npc.resident.librarian_01";
const ZEHRA = "npc.resident.builder_01";
const TRAVELER = "npc.visitor.traveler_01";
const SIKKE = "cur.soft.sikke_01";

interface Setup {
  buildings?: Array<[string, number]>;
  as?: number;
  seed?: number;
}

/** Until the building system arrives, the `buildings` branch is set up by hand (fields of docs/47 §4.2.7). */
function withWorld(root: SaveRoot, o: Setup): SaveRoot {
  let r = root;
  for (const [id, level] of o.buildings ?? []) {
    const t = internId(r, id);
    r = { ...t.root, buildings: [...t.root.buildings, { objectUid: 1_000_000 + t.root.buildings.length, defIx: t.ix, level }] };
  }
  if (o.as) r = { ...r, islands: r.islands.map((i, k) => (k === 0 ? { ...i, level: o.as! } : i)) };
  return r;
}

function setup(o: Setup = {}): Store {
  let s: Store;
  if (o.seed === undefined) s = newGameStore(content);
  else {
    const root = createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1_790_000_000_000, seed: o.seed, contentVersion: "1.0.0", appBuild: 1, manifestHash: "test" });
    s = new Store(createRegistry(), root, { dev: true, content });
  }
  fundStore(s, 500);
  s.reset(withWorld(s.getRoot(), o));
  return s;
}

/** Advances the action counter (every operation is one action). */
function act(s: Store, n = npc.NPC_RULES.offerEvery): void {
  for (let i = 0; i < n; i++) expect(s.dispatch({ type: "economy.grant", payload: { id: SIKKE, n: 1, reason: "test" } }, "system").ok).toBe(true);
}

const dispatchOk = (s: Store, type: string, payload: unknown) => {
  const r = s.dispatch({ type, payload });
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};

const entryOf = (s: Store, id: string): NpcState => {
  const root = s.getRoot();
  const ix = root.idTable.indexOf(id);
  return root.npcs.find((e) => e.defIx === ix && !e.visit)!;
};

const openRequests = (s: Store) => npc.npcOpenRequests(s.getRoot(), content);

const place = (s: Store, ref: string, x: number, z: number) => dispatchOk(s, "island.placeObject", { ref, pos: [x, 0, z], yaw: 0 });

describe("NPC içeriği", () => {
  const defs = () => content.withPrefix("npc").map((id) => content.get<Npc>(id)!);

  it("1.0'ın 8 NPC tipi ve 5 adımlı 3 öykülü sakin tanımlı; şemadan geçer", () => {
    const roles = new Set(defs().map((d) => d.role));
    for (const r of ["visitor", "merchant", "master", "artist", "scientist", "musician", "explorer", "child"]) expect(roles.has(r as Npc["role"])).toBe(true);
    const story = defs().filter((d) => d.story);
    expect(story.map((d) => d.id).sort()).toEqual([ZEHRA, LALE, SELIN].sort());
    for (const d of story) expect(d.story).toHaveLength(5);
    for (const d of defs()) expect(Npc.safeParse(d).success).toBe(true);
  });

  it("istekler resimli ve karşılanabilir: resim içerikte, hedef ölçülebilir, ödül türü desteklenir, verilen şey malzeme", () => {
    const problems: string[] = [];
    for (const d of defs()) {
      const steps = [...(d.requests ?? []), ...(d.story ?? [])];
      for (const r of steps) {
        const tag = `${d.id}/${"id" in r ? r.id : r.labelKey}`;
        if (!content.get(r.picture)) problems.push(`${tag}: resim yok ${r.picture}`);
        for (const o of r.objectives ?? []) {
          if (o.mode !== "state" || !npc.STATE_OBJECTIVES.has(o.type)) problems.push(`${tag}: ölçülemeyen hedef ${o.type}/${o.mode}`);
          if (o.id && !content.get(o.id)) problems.push(`${tag}: hedef yok ${o.id}`);
          if (o.tag && !o.id && content.withTag(o.tag).filter((x) => x.startsWith("deco.")).length === 0) problems.push(`${tag}: etiketli dekor yok ${o.tag}`);
        }
        for (const g of r.give ?? []) if (!g.id.startsWith("res.") || !content.get(g.id)) problems.push(`${tag}: verilen malzeme değil ${g.id}`);
        for (const w of r.rewards ?? []) if (!npc.NPC_REWARD_KINDS.has(w.kind)) problems.push(`${tag}: desteklenmeyen ödül ${w.kind}`);
      }
      for (const r of d.requests ?? []) {
        // At its own unlock level, on an empty island with plenty of materials, every request must be fulfillable.
        const s = setup({ as: Math.max(r.minAs ?? 1, 25) });
        if (!npc.requestFeasible(s.getRoot(), content, r)) problems.push(`${d.id}/${r.id}: karşılanamaz`);
      }
    }
    expect(problems).toEqual([]);
  });
});

describe("NPC açılma", () => {
  it("bina koşulu sağlanmadan açılmaz; sağlanınca açılır; ikinci kez açılmaz", () => {
    const s = setup();
    const r = s.dispatch({ type: "npc.unlock", payload: { npc: LALE } });
    expect(r.ok === false && r.code).toBe("locked");
    expect(npc.npcUnlockable(s.getRoot(), content, content.withPrefix("npc"))).toEqual([]);
    s.reset(withWorld(s.getRoot(), { buildings: [[CAFE, 1]] }));
    expect(npc.npcUnlockable(s.getRoot(), content, content.withPrefix("npc"))).toEqual([LALE]);
    dispatchOk(s, "npc.unlock", { npc: LALE });
    expect(entryOf(s, LALE)).toMatchObject({ met: true, friendship: 0, storyStep: 0 });
    const again = s.dispatch({ type: "npc.unlock", payload: { npc: LALE } });
    expect(again.ok === false && again.code).toBe("already_unlocked");
    // Visitors depend on the island's appeal: Café + AS 6.
    expect(s.dispatch({ type: "npc.unlock", payload: { npc: TRAVELER } }).ok).toBe(false);
    s.reset(withWorld(s.getRoot(), { as: 6 }));
    dispatchOk(s, "npc.unlock", { npc: TRAVELER });
  });
});

describe("NPC istekleri", () => {
  it("belirleyici: aynı tohum ve aynı eylemler aynı isteği üretir; farklı tohumlar farklı istekler verebilir", () => {
    const run = (seed: number) => {
      const s = setup({ seed, buildings: [[CAFE, 1], [LIB, 1]], as: 25 });
      dispatchOk(s, "npc.unlock", { npc: LALE });
      dispatchOk(s, "npc.unlock", { npc: SELIN });
      dispatchOk(s, "npc.unlock", { npc: TRAVELER });
      act(s);
      dispatchOk(s, "npc.offerRequest", {});
      act(s);
      dispatchOk(s, "npc.offerRequest", {});
      return openRequests(s).map((b) => `${b.npc}:${b.id}:${b.rid}`);
    };
    expect(run(7)).toEqual(run(7));
    const variety = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) variety.add(run(seed).join("|"));
    expect(variety.size).toBeGreaterThan(1);
  });

  it("saatsiz üretim: 12 eylemden önce istek yok; açık istek en çok 3; son şablonlar tekrar etmez", () => {
    const s = setup({ buildings: [[CAFE, 1]], as: 25 });
    dispatchOk(s, "npc.unlock", { npc: TRAVELER });
    act(s);
    dispatchOk(s, "npc.offerRequest", { npc: TRAVELER });
    expect(npc.npcOfferDue(s.getRoot())).toBe(false);
    const soon = s.dispatch({ type: "npc.offerRequest", payload: { npc: TRAVELER } });
    expect(soon.ok === false && soon.code).toBe("too_soon");
    act(s);
    dispatchOk(s, "npc.offerRequest", { npc: TRAVELER });
    act(s);
    dispatchOk(s, "npc.offerRequest", { npc: TRAVELER });
    const ids = openRequests(s).map((b) => b.id);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    act(s);
    const full = s.dispatch({ type: "npc.offerRequest", payload: {} });
    expect(full.ok === false && full.code).toBe("open_full");
    // Each visitor is a separate person and carries a single request.
    expect(s.getRoot().npcs.filter((e) => e.visit)).toHaveLength(3);
  });

  it("ziyaretçi sayısı AS ile sınırlı; yer yoksa sıra sakine geçer", () => {
    const s = setup({ buildings: [[CAFE, 1]], as: 6 });
    dispatchOk(s, "npc.unlock", { npc: TRAVELER });
    dispatchOk(s, "npc.unlock", { npc: LALE });
    act(s);
    dispatchOk(s, "npc.offerRequest", {});
    expect(openRequests(s)[0]!.def).toBe(TRAVELER);
    act(s);
    const r = s.dispatch({ type: "npc.offerRequest", payload: { npc: TRAVELER } });
    expect(r.ok === false && r.code).toBe("no_requester");
    dispatchOk(s, "npc.offerRequest", {});
    expect(openRequests(s).map((b) => b.def).sort()).toEqual([LALE, TRAVELER].sort());
  });

  it("tamamlama: koşul sağlanmadan reddedilir; sağlanınca Sikke + dostluk; ikinci kez ödül yok; geri alınamaz", () => {
    const s = setup({ buildings: [[CAFE, 1]], as: 6 });
    dispatchOk(s, "npc.unlock", { npc: LALE });
    act(s);
    dispatchOk(s, "npc.offerRequest", { npc: LALE });
    const bubble = openRequests(s)[0]!;
    const t = content.get<Npc>(LALE)!.requests!.find((x) => x.id === bubble.id)!;
    expect(bubble.picture).toBe(t.picture);

    if (t.objectives.length) {
      const before = s.getState();
      const no = s.dispatch({ type: "npc.completeRequest", payload: { rid: bubble.rid } });
      expect(no.ok === false && no.code).toBe("not_met");
      expect(s.getState()).toBe(before);
      // Place the requested objects (the house building is not an object on the island: "near the house" is relaxed).
      let x = -96;
      for (const o of t.objectives) {
        const ref = o.id ?? (content.get<{ tags: string[] }>(t.picture)!.tags.includes(o.tag!) ? t.picture : content.withTag(o.tag!).find((d) => d.startsWith("deco."))!);
        for (let k = 0; k < o.count; k++) {
          place(s, ref, x, -96);
          x += 48;
        }
      }
    }
    expect(npc.npcOpenRequests(s.getRoot(), content)[0]!.ready).toBe(true);
    const coins = economyBalance(s.getRoot(), SIKKE);
    const give = t.give?.[0];
    const stock = give ? economyBalance(s.getRoot(), give.id) : 0;
    const res = dispatchOk(s, "npc.completeRequest", { rid: bubble.rid });
    expect(res.events.some((e) => e.type === "npc.requestCompleted")).toBe(true);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coins + npc.coinReward(6, t.coinMul ?? 100));
    if (give) expect(economyBalance(s.getRoot(), give.id)).toBe(stock - give.n);
    expect(entryOf(s, LALE)).toMatchObject({ friendship: 1, requestsDone: 1 });
    expect(entryOf(s, LALE).request).toBeUndefined();

    // Idempotent: a second call with the same request ID is rejected and leaves no trace.
    const st = s.getState();
    const twice = s.dispatch({ type: "npc.completeRequest", payload: { rid: bubble.rid } });
    expect(twice.ok === false && twice.code).toBe("no_request");
    expect(s.getState()).toBe(st);

    // Undo does not take back the reward: the top of the stack is the placements, the NPC step does not go onto the stack.
    const after = economyBalance(s.getRoot(), SIKKE);
    const placed = s.getRoot().islands[0]!.objects.length;
    for (let k = 0; k < placed; k++) dispatchOk(s, "history.undo", { stack: "island" });
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(after + placementCoins(t));
    expect(entryOf(s, LALE)).toMatchObject({ friendship: 1, requestsDone: 1 });
    expect(SaveRoot.safeParse(s.getRoot()).success).toBe(true);
  });

  it("malzeme verme: yetersizse reddedilir; tamamlanınca harcanır", () => {
    const s = setup({ buildings: [[HUT, 1]], as: 6 });
    dispatchOk(s, "npc.unlock", { npc: ZEHRA });
    let bubble = undefined as ReturnType<typeof openRequests>[number] | undefined;
    for (let i = 0; i < 20 && !bubble; i++) {
      act(s);
      dispatchOk(s, "npc.offerRequest", { npc: ZEHRA });
      const b = openRequests(s)[0]!;
      if (b.id.startsWith("give_")) bubble = b;
      else dispatchOk(s, "npc.declineRequest", { rid: b.rid });
    }
    expect(bubble).toBeDefined();
    const t = content.get<Npc>(ZEHRA)!.requests!.find((x) => x.id === bubble!.id)!;
    const g = t.give![0]!;
    const have = economyBalance(s.getRoot(), g.id);
    dispatchOk(s, "economy.spend", { id: g.id, n: have, reason: "test" });
    const no = s.dispatch({ type: "npc.completeRequest", payload: { rid: bubble!.rid } });
    expect(no.ok === false && no.code).toBe("insufficient");
    dispatchOk(s, "economy.grant", { id: g.id, n: g.n + 2, reason: "test" });
    dispatchOk(s, "npc.completeRequest", { rid: bubble!.rid });
    expect(economyBalance(s.getRoot(), g.id)).toBe(2);
  });

  it("reddetmenin cezası yok: dostluk, Sikke, sayaçlar aynı; ziyaretçi ayrılır; şablon havuza döner", () => {
    const s = setup({ buildings: [[CAFE, 1]], as: 6 });
    dispatchOk(s, "npc.unlock", { npc: LALE });
    dispatchOk(s, "npc.unlock", { npc: TRAVELER });
    act(s);
    dispatchOk(s, "npc.offerRequest", { npc: TRAVELER });
    act(s);
    dispatchOk(s, "npc.offerRequest", { npc: LALE });
    const coins = economyBalance(s.getRoot(), SIKKE);
    const lale = entryOf(s, LALE);
    for (const b of openRequests(s)) {
      const r = dispatchOk(s, "npc.declineRequest", { rid: b.rid });
      expect(r.events[0]!.type).toBe("npc.requestDeclined");
    }
    expect(openRequests(s)).toEqual([]);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coins);
    const after = entryOf(s, LALE);
    expect(after.friendship).toBe(lale.friendship);
    expect(after.requestsDone).toBe(lale.requestsDone);
    expect(after.recent).not.toContain(lale.request!.id);
    expect(s.getRoot().npcs.some((e) => e.visit)).toBe(false);
    const again = s.dispatch({ type: "npc.declineRequest", payload: { rid: lale.request!.rid } });
    expect(again.ok).toBe(false);
  });
});

/** Coin cost of the objects the request asks for (refunded when the placement is undone). */
function placementCoins(t: NonNullable<Npc["requests"]>[number]): number {
  let coin = 0;
  for (const o of t.objectives) {
    const ref = o.id ?? (content.get<{ tags: string[] }>(t.picture)!.tags.includes(o.tag!) ? t.picture : content.withTag(o.tag!).find((d) => d.startsWith("deco."))!);
    const rcp = content.get<{ recipe: string }>(ref)!.recipe;
    coin += (content.get<{ coin?: number }>(rcp)!.coin ?? 0) * o.count;
  }
  return coin;
}

describe("sakin öyküsü", () => {
  it("5 adım sırayla ilerler: kapı (dostluk, bina seviyesi) ve ilk istek; ödül ve dostluk verir", () => {
    const s = setup({ buildings: [[CAFE, 1]], as: 6 });
    dispatchOk(s, "npc.unlock", { npc: LALE });
    const coins = economyBalance(s.getRoot(), SIKKE);
    dispatchOk(s, "npc.advanceStory", { npc: LALE });
    expect(entryOf(s, LALE)).toMatchObject({ storyStep: 1, friendship: 2 });
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coins + 150);

    // Step 2: table + two chairs.
    const no = s.dispatch({ type: "npc.advanceStory", payload: { npc: LALE } });
    expect(no.ok === false && no.code).toBe("not_met");
    expect(npc.npcStoryReady(s.getRoot(), content, LALE)).toBe(false);
    place(s, "deco.table.table_01", -64, -64);
    place(s, "deco.seat.chair_01", -32, -64);
    place(s, "deco.seat.chair_01", 0, -64);
    expect(npc.npcStoryReady(s.getRoot(), content, LALE)).toBe(true);
    dispatchOk(s, "npc.advanceStory", { npc: LALE });
    expect(entryOf(s, LALE)).toMatchObject({ storyStep: 2, friendship: 4 });

    // Step 3: friendship 4 + Café L2.
    const gate = s.dispatch({ type: "npc.advanceStory", payload: { npc: LALE } });
    expect(gate.ok === false && gate.code).toBe("gate_closed");
    s.reset({ ...s.getRoot(), buildings: s.getRoot().buildings.map((b) => ({ ...b, level: 3 })) });
    dispatchOk(s, "npc.advanceStory", { npc: LALE });
    expect(entryOf(s, LALE).storyStep).toBe(3);

    // Step 4: friendship 9 -> requests raise friendship (+1 each).
    expect(s.dispatch({ type: "npc.advanceStory", payload: { npc: LALE } }).ok).toBe(false);
    s.reset({ ...s.getRoot(), npcs: s.getRoot().npcs.map((e) => ({ ...e, friendship: 15 })) });
    dispatchOk(s, "npc.advanceStory", { npc: LALE });
    const pearls = economyBalance(s.getRoot(), "cur.premium.inci_01");
    dispatchOk(s, "npc.advanceStory", { npc: LALE });
    expect(entryOf(s, LALE).storyStep).toBe(5);
    expect(economyBalance(s.getRoot(), "cur.premium.inci_01")).toBe(pearls + 5);
    const done = s.dispatch({ type: "npc.advanceStory", payload: { npc: LALE } });
    expect(done.ok === false && done.code).toBe("story_done");
    // Friendship never decreases; story steps do not go onto the undo stack.
    expect(entryOf(s, LALE).friendship).toBe(19);
  });

  it("Zehra Usta'nın ilk isteği malzeme verme: harcanır", () => {
    const s = setup({ buildings: [[HUT, 1]], as: 12 });
    dispatchOk(s, "npc.unlock", { npc: ZEHRA });
    dispatchOk(s, "npc.advanceStory", { npc: ZEHRA });
    const wood = economyBalance(s.getRoot(), "res.raw.wood_01");
    const metal = economyBalance(s.getRoot(), "res.raw.metal_01");
    dispatchOk(s, "npc.advanceStory", { npc: ZEHRA });
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(wood - 10);
    expect(economyBalance(s.getRoot(), "res.raw.metal_01")).toBe(metal - 4);
  });

  it("öyküsü olmayan sakin ve kilitli sakin reddedilir", () => {
    const s = setup({ buildings: [[CAFE, 1]], as: 6 });
    expect(s.dispatch({ type: "npc.advanceStory", payload: { npc: LALE } }).ok).toBe(false);
    dispatchOk(s, "npc.unlock", { npc: TRAVELER });
    const r = s.dispatch({ type: "npc.advanceStory", payload: { npc: TRAVELER } });
    expect(r.ok === false && r.code).toBe("no_story");
  });
});
