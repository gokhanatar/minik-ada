import { QuestState, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import { describe, expect, it } from "vitest";
import type { TxRecord } from "../../commands/dispatch";
import type { CommandHandler } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { idIndex, internId } from "../../shared/id-table";
import { createProfile } from "../../state/profile";
import { Store } from "../../state/store";
import { createRegistry, economyBalance } from "../index";
import { AUTO_ACTIVE_MAX, questsOf, selectHudQuest } from "./index";

/**
 * Quest system unit tests: fake content + a test command that emits events. Integration tests with real content
 * (placement, buildings, crafting) are in packages/testkit/src/quest*.test.ts.
 */

const SIKKE = "cur.soft.sikke_01";
const ILHAM = "cur.unlock.ilham_01";
const PLAYER = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";

type Def = Record<string, unknown>;
function quest(id: string, o: Def = {}): Def {
  return {
    id,
    ver: 1,
    since: "1.0.0",
    pack: "core",
    tags: ["quest"],
    nameKey: `${id}.name`,
    origin: "base",
    kind: "craft",
    steps: [{ id: "s1", objectives: [{ type: "craft", mode: "event", count: 1 }] }],
    rewards: [],
    repeat: "once",
    optional: true,
    priority: 40,
    picture: { target: "deco.seat.bench_01", rewardIcon: SIKKE },
    ...o,
  };
}

const obj = (type: string, o: Def = {}) => ({ type, mode: "event", count: 1, ...o });
const step = (id: string, objectives: Def[], rewards?: Def[]) => ({ id, objectives, ...(rewards ? { rewards } : {}) });
const coin = (n: number) => ({ kind: "currency", id: SIKKE, n });

function makeContent(defs: Def[]): ContentLookup {
  const map = new Map(defs.map((d) => [d["id"] as string, d]));
  map.set("rcp.deco.bench_01", { id: "rcp.deco.bench_01", tags: ["craft", "seat"], output: { id: "deco.seat.bench_01" } });
  map.set("rcp.deco.chair_01", { id: "rcp.deco.chair_01", tags: ["craft", "seat"], output: { id: "deco.seat.chair_01" } });
  map.set("rcp.deco.flower_01", { id: "rcp.deco.flower_01", tags: ["craft", "plant"], output: { id: "deco.plant.flower_01" } });
  map.set("rcp.special.lamp_01", { id: "rcp.special.lamp_01", tags: ["craft"], origin: "quest", output: { id: "deco.light.lamp_01" } });
  return {
    get: <T>(id: string) => map.get(id) as T | undefined,
    rule: () => undefined,
    withPrefix: (p: string) => [...map.keys()].filter((k) => k.startsWith(`${p}.`)).sort(),
  };
}

const Emit = z.object({ events: z.array(z.object({ type: z.string(), data: z.record(z.string(), z.unknown()) })) });
const emitHandler: CommandHandler<z.infer<typeof Emit>> = {
  type: "test.emit",
  schema: Emit,
  undoable: true,
  important: false,
  validate: () => null,
  apply: (root, p) => ({ root, events: p.events, inverse: [] }),
};

function newStore(content: ContentLookup, root?: SaveRoot): Store {
  const reg = createRegistry().register(emitHandler);
  const r = root ?? createProfile({ playerId: PLAYER, deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 1, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
  return new Store(reg, r, { dev: true, content });
}

const ok = (s: Store, type: string, payload: unknown = {}) => {
  const r = s.dispatch({ type, payload });
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};
const emit = (s: Store, ...events: Array<[string, Def]>) => ok(s, "test.emit", { events: events.map(([type, data]) => ({ type, data })) });
const craft = (recipe: string, qty = 1): [string, Def] => ["craft.done", { recipe, qty }];
const entry = (s: Store, id: string) => questsOf(s.getRoot()).active.find((e) => e.id === id);
const tick = (s: Store) => ok(s, "economy.grant", { id: SIKKE, n: 1, reason: "t" });

/** Marks the quest as "claimed" by hand (test shortcut; it does not reopen). */
function forceDone(s: Store, ids: string[]) {
  let r = s.getRoot();
  const done: number[] = [...r.quests.done];
  for (const id of ids) {
    const t = internId(r, id);
    r = t.root;
    done.push(t.ix);
  }
  s.reset({ ...r, quests: { ...r.quests, active: r.quests.active.filter((e) => !ids.includes(e.id)), done } });
}

function setLevel(s: Store, level: number) {
  const r = s.getRoot();
  s.reset({ ...r, islands: r.islands.map((i, k) => (k === 0 ? { ...i, level } : i)) });
}

describe("görev akışı", () => {
  it("kilidi açık görev ilk işlemde etkinleşir; olaylarla ilerler; ara adım ödülü adımda, son ödül teslimde", () => {
    const c = makeContent([
      quest("qst.craft.chain_01", {
        steps: [step("a", [obj("craft", { count: 2 })], [coin(5)]), step("b", [obj("craft", { id: "rcp.deco.chair_01" })])],
        rewards: [coin(40), { kind: "currency", id: ILHAM, n: 10 }, { kind: "recipe", id: "rcp.special.lamp_01" }],
      }),
    ]);
    const s = newStore(c);
    tick(s);
    expect(entry(s, "qst.craft.chain_01")).toMatchObject({ step: 0, status: "active", progress: [0] });
    emit(s, craft("rcp.deco.bench_01"));
    expect(entry(s, "qst.craft.chain_01")!.progress).toEqual([1]);
    const before = economyBalance(s.getRoot(), SIKKE);
    // A second production in one transaction: the step ends, and the same event does not count toward the new step.
    emit(s, craft("rcp.deco.chair_01"));
    expect(entry(s, "qst.craft.chain_01")).toMatchObject({ step: 1, status: "active", progress: [0] });
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(before + 5);
    emit(s, craft("rcp.deco.bench_01"));
    expect(entry(s, "qst.craft.chain_01")!.progress).toEqual([0]);
    const r = emit(s, craft("rcp.deco.chair_01"));
    expect(r.events.map((e) => e.type)).toContain("quest.completed");
    expect(entry(s, "qst.craft.chain_01")!.status).toBe("claimable");
    expect(s.dispatch({ type: "quest.claim", payload: { quest: "qst.craft.chain_01" } }).ok).toBe(true);
    const root = s.getRoot();
    expect(entry(s, "qst.craft.chain_01")).toBeUndefined();
    expect(questsOf(root).done).toEqual([idIndex(root, "qst.craft.chain_01")]);
    expect(economyBalance(root, SIKKE)).toBe(before + 5 + 40);
    expect(economyBalance(root, ILHAM)).toBe(10);
    expect(root.inventory.recipes).toContain(idIndex(root, "rcp.special.lamp_01"));
    // Idempotent: a second claim is rejected and it does not reopen.
    const again = s.dispatch({ type: "quest.claim", payload: { quest: "qst.craft.chain_01" } });
    expect(again.ok === false && again.code).toBe("already_claimed");
    tick(s);
    expect(entry(s, "qst.craft.chain_01")).toBeUndefined();
    expect(QuestState.safeParse(s.getRoot().quests).success).toBe(true);
  });

  it("teslim sonraki görevi açar (2. tepki turu); önceden sağlanmış durum hedefi hemen 'claimable'", () => {
    const c = makeContent([
      quest("qst.craft.first_01", { rewards: [coin(10)] }),
      quest("qst.craft.second_01", {
        unlock: { type: "quest_done", id: "qst.craft.first_01" },
        steps: [step("s1", [obj("research", { mode: "state" })])],
        onStart: [{ kind: "material", id: "res.proc.plank_01", n: 3 }],
      }),
    ]);
    const s = newStore(c);
    // Research was done beforehand (retroactively fair, docs/27 §1-7).
    const t = internId(s.getRoot(), "research.yapi.kule_01");
    s.reset({ ...t.root, research: { done: [t.ix] } });
    tick(s);
    emit(s, craft("rcp.deco.bench_01"));
    expect(entry(s, "qst.craft.second_01")).toBeUndefined();
    const r = ok(s, "quest.claim", { quest: "qst.craft.first_01" });
    expect(r.events.map((e) => e.type)).toEqual(expect.arrayContaining(["quest.claimed", "quest.activated", "quest.completed"]));
    expect(entry(s, "qst.craft.second_01")!.status).toBe("claimable");
    expect(economyBalance(s.getRoot(), "res.proc.plank_01")).toBe(3);
  });

  it("ayrık (distinct) sayım ve etiket süzgeci; çıktı etiketi de eşleşir", () => {
    const c = makeContent([quest("qst.craft.three_01", { steps: [step("s1", [obj("craft", { count: 3, distinct: true }), obj("craft", { tag: "seat", count: 2 })])] })]);
    const s = newStore(c);
    tick(s);
    emit(s, craft("rcp.deco.bench_01"), craft("rcp.deco.bench_01", 3));
    expect(entry(s, "qst.craft.three_01")!.progress).toEqual([1, 2]);
    expect(entry(s, "qst.craft.three_01")!.seen).toEqual([["rcp.deco.bench_01"], []]);
    emit(s, craft("rcp.deco.flower_01"));
    expect(entry(s, "qst.craft.three_01")!.progress).toEqual([2, 2]);
    emit(s, craft("rcp.deco.chair_01"));
    expect(entry(s, "qst.craft.three_01")!.status).toBe("claimable");
  });

  it("aynı ada nesnesi bir kez sayılır (geri getirme/yeniden yerleştirme olayı)", () => {
    const c = makeContent([quest("qst.craft.place_01", { steps: [step("s1", [obj("place", { count: 3 })])] })]);
    const s = newStore(c);
    tick(s);
    emit(s, ["island.objectPlaced", { uid: 7, ref: "deco.seat.bench_01", island: 0 }]);
    emit(s, ["island.objectPlaced", { uid: 7, ref: "deco.seat.bench_01", island: 0 }]);
    emit(s, ["island.objectPlaced", { uid: 8, ref: "bld.home.house_01", island: 0 }]);
    expect(entry(s, "qst.craft.place_01")!.progress).toEqual([1]);
  });

  it("durum kipi: güncel durumu ölçer, durum geri giderse ilerleme de gider", () => {
    const c = makeContent([quest("qst.build.house_01", { kind: "building", steps: [step("s1", [obj("upgrade", { mode: "state", id: "bld.home.house_01", count: 3 })])] })]);
    const s = newStore(c);
    tick(s);
    expect(entry(s, "qst.build.house_01")!.progress).toEqual([0]);
    const t = internId(s.getRoot(), "bld.home.house_01");
    s.reset({ ...t.root, buildings: [{ objectUid: 1, defIx: t.ix, level: 2 }] });
    tick(s);
    expect(entry(s, "qst.build.house_01")!.progress).toEqual([2]);
    s.reset({ ...s.getRoot(), buildings: [] });
    tick(s);
    expect(entry(s, "qst.build.house_01")!.progress).toEqual([0]);
    s.reset({ ...s.getRoot(), buildings: [{ objectUid: 1, defIx: t.ix, level: 3 }] });
    tick(s);
    expect(entry(s, "qst.build.house_01")!.status).toBe("claimable");
  });

  it("where bağlamı: koşul sağlanmıyorsa olay sayılmaz", () => {
    const c = makeContent([quest("qst.explore.night_01", { kind: "explore", steps: [step("s1", [obj("craft", { where: { type: "day_phase", phase: "night" } })])] })]);
    const s = newStore(c);
    tick(s);
    emit(s, craft("rcp.deco.bench_01"));
    expect(entry(s, "qst.explore.night_01")!.progress).toEqual([0]);
    const r = s.getRoot();
    s.reset({ ...r, meta: { ...r.meta, clock: { ...r.meta.clock, phaseOverride: "night" } } });
    emit(s, craft("rcp.deco.bench_01"));
    expect(entry(s, "qst.explore.night_01")!.status).toBe("claimable");
  });

  it("otomatik açılım tavanı günlük önerilere yer bırakır; sıra öncelik + kimlik", () => {
    const defs = Array.from({ length: AUTO_ACTIVE_MAX + 3 }, (_, i) => quest(`qst.craft.q${String(i).padStart(2, "0")}_01`, { priority: i === 11 ? 90 : 40 }));
    const s = newStore(makeContent(defs));
    tick(s);
    const ids = questsOf(s.getRoot()).active.map((e) => e.id);
    expect(ids).toHaveLength(AUTO_ACTIVE_MAX);
    expect(ids).toContain("qst.craft.q11_01");
    expect(ids).not.toContain("qst.craft.q14_01");
  });
});

describe("geri al ve yeniden oynatma", () => {
  it("olayı geri almak görev ilerlemesini de geri alır; yinele ödülü iki kez vermez", () => {
    const c = makeContent([quest("qst.craft.two_01", { steps: [step("a", [obj("craft")], [coin(7)]), step("b", [obj("craft")])] })]);
    const s = newStore(c);
    tick(s);
    const coins0 = economyBalance(s.getRoot(), SIKKE);
    emit(s, craft("rcp.deco.bench_01"));
    expect(entry(s, "qst.craft.two_01")!.step).toBe(1);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coins0 + 7);
    ok(s, "history.undo", { stack: "island" });
    expect(entry(s, "qst.craft.two_01")).toMatchObject({ step: 0, progress: [0] });
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coins0);
    ok(s, "history.redo", { stack: "island" });
    expect(entry(s, "qst.craft.two_01")!.step).toBe(1);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(coins0 + 7);
  });

  it("açılmayı geri almak onStart ödülünü de geri alır; sonraki işlemde yeniden açılır", () => {
    const c = makeContent([quest("qst.craft.gift_01", { unlock: { type: "as_gte", value: 2 }, onStart: [{ kind: "material", id: "res.raw.wood_01", n: 4 }] })]);
    const s = newStore(c);
    tick(s);
    expect(entry(s, "qst.craft.gift_01")).toBeUndefined();
    setLevel(s, 2);
    emit(s, craft("rcp.deco.flower_01"));
    expect(entry(s, "qst.craft.gift_01")).toBeDefined();
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(4);
    ok(s, "history.undo", { stack: "island" });
    expect(entry(s, "qst.craft.gift_01")).toBeUndefined();
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(0);
    tick(s);
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(4);
  });

  it("günlük kayıt -> yeniden oynatma aynı durumu verir (tepkiler yeniden üretilir)", () => {
    const defs = [
      quest("qst.craft.aa_01", { rewards: [coin(10)], steps: [step("s1", [obj("craft", { count: 2, distinct: true })])] }),
      quest("qst.craft.bb_01", { unlock: { type: "quest_done", id: "qst.craft.aa_01" }, onStart: [coin(3)] }),
      quest("qst.daily.craft_01", { kind: "daily", repeat: "pool", rewards: [coin(15)] }),
    ];
    const c = makeContent(defs);
    const s = newStore(c);
    setLevel(s, 6);
    const start = s.getRoot();
    const records: TxRecord[] = [];
    s.onCommit((r) => records.push(r));
    tick(s);
    emit(s, craft("rcp.deco.bench_01"));
    emit(s, craft("rcp.deco.chair_01"));
    ok(s, "history.undo", { stack: "island" });
    ok(s, "history.redo", { stack: "island" });
    ok(s, "quest.claim", { quest: "qst.craft.aa_01" });
    ok(s, "quest.refreshDaily");
    ok(s, "quest.takeDaily", { quest: "qst.daily.craft_01" });
    emit(s, craft("rcp.deco.bench_01"));
    ok(s, "quest.pin", { quest: "qst.craft.bb_01" });
    const b = newStore(c, start);
    for (const rec of records) expect(b.replay(rec).ok, `seq ${rec.seq}`).toBe(true);
    expect(JSON.stringify(b.getRoot())).toBe(JSON.stringify(s.getRoot()));
  });
});

describe("oyuncu komutları", () => {
  it("öğretici atlanır; kalan adım ödülleri ve teslim ödülü yine verilir", () => {
    const c = makeContent([
      quest("qst.tutorial.step_01", { kind: "tutorial", skippable: true, steps: [step("a", [obj("craft")], [coin(5)]), step("b", [obj("craft")])], rewards: [coin(30)] }),
      quest("qst.craft.plain_01"),
    ]);
    const s = newStore(c);
    tick(s);
    const before = economyBalance(s.getRoot(), SIKKE);
    const bad = s.dispatch({ type: "quest.skip", payload: { quest: "qst.craft.plain_01" } });
    expect(bad.ok === false && bad.code).toBe("not_skippable");
    ok(s, "quest.skip", { quest: "qst.tutorial.step_01" });
    const root = s.getRoot();
    expect(economyBalance(root, SIKKE)).toBe(before + 35);
    const ix = idIndex(root, "qst.tutorial.step_01");
    expect(questsOf(root).done).toContain(ix);
    expect(questsOf(root).skipped).toEqual([ix]);
  });

  it("sabitle ve gizle: gizli görev balona çıkmaz ama ilerler; yalnızca yaratıcı/günlük gizlenir", () => {
    const c = makeContent([quest("qst.create.spin_01", { kind: "creative", priority: 20 }), quest("qst.craft.plain_01")]);
    const s = newStore(c);
    tick(s);
    expect(s.dispatch({ type: "quest.hide", payload: { quest: "qst.craft.plain_01", hidden: true } }).ok).toBe(false);
    ok(s, "quest.hide", { quest: "qst.create.spin_01", hidden: true });
    ok(s, "quest.pin", { quest: "qst.create.spin_01" });
    expect(selectHudQuest(s.getRoot(), c)).toMatchObject({ id: "qst.create.spin_01", reason: "pinned" });
    ok(s, "quest.pin", { quest: null });
    expect(selectHudQuest(s.getRoot(), c)!.id).toBe("qst.craft.plain_01");
    emit(s, craft("rcp.deco.bench_01"));
    expect(entry(s, "qst.create.spin_01")!.status).toBe("claimable");
    expect(selectHudQuest(s.getRoot(), c)).toMatchObject({ id: "qst.craft.plain_01", reason: "claimable" });
    expect(s.dispatch({ type: "quest.pin", payload: { quest: "qst.none.none_01" } }).ok).toBe(false);
  });

  it("günlük 3 öneri: AS 6'da açılır, aynı gün aynı öneriler, farklı kategoriler; birikmez", () => {
    const defs = [
      ...["craft", "gather", "place", "spend"].map((t) => quest(`qst.daily.${t}_01`, { kind: "daily", repeat: "pool", steps: [step("s1", [obj(t)])], rewards: [coin(15)] })),
      quest("qst.daily.craft_02", { kind: "daily", repeat: "pool", steps: [step("s1", [obj("craft", { count: 2 })])], rewards: [coin(15)] }),
    ];
    const c = makeContent(defs);
    const s = newStore(c);
    const locked = s.dispatch({ type: "quest.refreshDaily", payload: {} });
    expect(locked.ok === false && locked.code).toBe("locked");
    setLevel(s, 6);
    ok(s, "quest.refreshDaily");
    const offers = questsOf(s.getRoot()).daily!.offers;
    expect(offers).toHaveLength(3);
    const cats = offers.map((id) => (c.get<{ steps: { objectives: { type: string }[] }[] }>(id)!.steps[0]!.objectives[0]!.type));
    expect(new Set(cats).size).toBe(3);
    expect(questsOf(s.getRoot()).active.some((e) => e.daily)).toBe(false); // optional: does not start on its own
    const same = s.dispatch({ type: "quest.refreshDaily", payload: {} });
    expect(same.ok === false && same.code).toBe("same_day");
    // Same player + day -> same suggestions (independent store).
    const s2 = newStore(c);
    setLevel(s2, 6);
    ok(s2, "quest.refreshDaily");
    expect(questsOf(s2.getRoot()).daily!.offers).toEqual(offers);

    ok(s, "quest.takeDaily", { quest: offers[0]! });
    ok(s, "quest.takeDaily", { quest: offers[1]! });
    const daily = questsOf(s.getRoot()).active.filter((e) => e.daily);
    expect(daily).toHaveLength(2);
    // One finishes (awaiting its reward), the other is left half done.
    const doneId = offers.find((id) => id === "qst.daily.craft_01" || id === "qst.daily.craft_02");
    if (doneId && questsOf(s.getRoot()).daily!.taken.includes(doneId)) emit(s, craft("rcp.deco.bench_01", 2));
    const claimable = questsOf(s.getRoot()).active.filter((e) => e.daily && e.status === "claimable").map((e) => e.id);
    const r = s.getRoot();
    s.reset({ ...r, meta: { ...r.meta, clock: { ...r.meta.clock, dayCount: r.meta.clock.dayCount + 1 } } });
    ok(s, "quest.refreshDaily");
    const left = questsOf(s.getRoot()).active.filter((e) => e.daily).map((e) => e.id);
    expect(left).toEqual(claimable);
    for (const id of claimable) {
      ok(s, "quest.claim", { quest: id });
      expect(questsOf(s.getRoot()).done).not.toContain(idIndex(s.getRoot(), id));
    }
  });
});

describe("HUD görev balonu", () => {
  it("öncelik: sabitlenen > ödülü bekleyen > öğretici > hikaye (en son ilerleyen) > en ileri > yaratıcı > günlük", () => {
    const c = makeContent([
      quest("qst.tutorial.tt_01", { kind: "tutorial", skippable: true, priority: 100, steps: [step("s1", [obj("gather", { count: 5 })])] }),
      quest("qst.story.sa_01", { kind: "story", priority: 70, steps: [step("s1", [obj("spend", { count: 9 })])] }),
      quest("qst.story.sb_01", { kind: "story", priority: 70, steps: [step("s1", [obj("sell", { count: 9 })])] }),
      quest("qst.craft.cp_01", { kind: "craft", steps: [step("s1", [obj("craft", { count: 4 })])] }),
      quest("qst.build.bp_01", { kind: "building", priority: 50, steps: [step("s1", [obj("craft", { tag: "plant", count: 2 })])] }),
      quest("qst.create.cc_01", { kind: "creative", priority: 20, steps: [step("s1", [obj("photo_take")])] }),
    ]);
    const s = newStore(c);
    expect(selectHudQuest(s.getRoot(), c)).toBeNull();
    tick(s);
    expect(selectHudQuest(s.getRoot(), c)).toMatchObject({ id: "qst.tutorial.tt_01", reason: "tutorial" });
    ok(s, "quest.skip", { quest: "qst.tutorial.tt_01" });
    emit(s, ["economy.spent", { id: SIKKE, n: 1 }]);
    emit(s, ["market.sold", { id: "res.raw.wood_01", n: 1 }]);
    expect(selectHudQuest(s.getRoot(), c)).toMatchObject({ id: "qst.story.sb_01", reason: "story" });
    emit(s, ["economy.spent", { id: SIKKE, n: 1 }]);
    expect(selectHudQuest(s.getRoot(), c)!.id).toBe("qst.story.sa_01");
    // Once stories finish: the highest progress ratio (1/2 > 1/4).
    forceDone(s, ["qst.story.sa_01", "qst.story.sb_01"]);
    emit(s, craft("rcp.deco.flower_01"));
    expect(selectHudQuest(s.getRoot(), c)).toMatchObject({ id: "qst.build.bp_01", reason: "progress", n: 1, of: 2 });
    emit(s, craft("rcp.deco.flower_01"));
    expect(selectHudQuest(s.getRoot(), c)).toMatchObject({ id: "qst.build.bp_01", reason: "claimable" });
    ok(s, "quest.claim", { quest: "qst.build.bp_01" });
    expect(selectHudQuest(s.getRoot(), c)).toMatchObject({ id: "qst.craft.cp_01", reason: "progress" });
    forceDone(s, ["qst.craft.cp_01"]);
    expect(selectHudQuest(s.getRoot(), c)).toMatchObject({ id: "qst.create.cc_01", reason: "creative" });
  });
});

describe("öykü bağı", () => {
  it("NPC öykü adımına bağlı görev yalnızca adım ilerleyince tamamlanır; hedefler yalnızca halka içindir", () => {
    const npcDef = { id: "npc.resident.cook_01", tags: ["npc"], story: [{ quest: "qst.story.lale_01" }, { quest: "qst.story.lale_02" }] };
    const c0 = makeContent([quest("qst.story.lale_01", { kind: "story", giver: "npc.resident.cook_01", steps: [step("s1", [obj("craft")])] })]);
    const c: ContentLookup = { ...c0, get: <T>(id: string) => (id === npcDef.id ? (npcDef as T) : c0.get<T>(id)) };
    const s = newStore(c);
    tick(s);
    emit(s, craft("rcp.deco.bench_01"));
    expect(entry(s, "qst.story.lale_01")).toMatchObject({ status: "active", progress: [1] });
    const t = internId(s.getRoot(), npcDef.id);
    s.reset({ ...t.root, npcs: [{ defIx: t.ix, met: true, friendship: 1, storyStep: 1, requestsDone: 0, lastOfferSeq: 0, recipesGiven: 0, recent: [] }] });
    emit(s, ["npc.storyAdvanced", { npc: npcDef.id, step: 1, quest: "qst.story.lale_01" }]);
    expect(entry(s, "qst.story.lale_01")!.status).toBe("claimable");
  });
});

describe("ödül sistemi", () => {
  it("inventory.grantRecipe ve reward.grant: ekler, idempotent, ters komutla geri alınır", () => {
    const s = newStore(makeContent([]));
    ok(s, "inventory.grantRecipe", { id: "rcp.special.lamp_01" });
    const ix = idIndex(s.getRoot(), "rcp.special.lamp_01");
    expect(s.getRoot().inventory.recipes).toEqual([ix]);
    const again = ok(s, "inventory.grantRecipe", { id: "rcp.special.lamp_01" });
    expect(again.events).toEqual([]);
    ok(s, "history.undo", { stack: "island" });
    expect(s.getRoot().inventory.recipes).toEqual([]);
    ok(s, "reward.grant", { kind: "cpart", id: "cpart.hat.straw_01" });
    ok(s, "reward.grant", { kind: "emblem", id: "emb.icon.star_01" });
    const root = s.getRoot();
    expect(root.inventory.cparts).toEqual([idIndex(root, "cpart.hat.straw_01")]);
    expect(root.inventory.items).toEqual([idIndex(root, "emb.icon.star_01")]);
    ok(s, "history.undo", { stack: "island" });
    expect(s.getRoot().inventory.items).toEqual([]);
  });
});
