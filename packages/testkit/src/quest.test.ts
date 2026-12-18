import type { ContentDb } from "@minik/content";
import { loadSources, validateDefs, type SourceDef } from "@minik/content/compiler";
import { AS_THRESHOLDS, createProfile, createRegistry, economyBalance, encodePayload, internId, quest, Store, toPersisted, type TxRecord } from "@minik/core";
import { Quest, QuestState, SaveRoot, type Npc } from "@minik/schema";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newFreshStore, newGameStore, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/**
 * The quest system with real content (docs/27, docs/61): the tutorial chain end to end with building/placement/gathering/
 * crafting commands, undo, replay, the NPC story link and the quest validator.
 */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const SIKKE = "cur.soft.sikke_01";
const LALE = "npc.resident.cook_01";
const CAFE = "bld.community.cafe_01";

const run = (s: Store, type: string, payload: unknown = {}) => {
  const r = s.dispatch({ type, payload });
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};
const entry = (s: Store, id: string) => quest.questsOf(s.getRoot()).active.find((e) => e.id === id);
const doneIds = (s: Store) => quest.questsOf(s.getRoot()).done.map((ix) => s.getRoot().idTable[ix]);
const top = (s: Store) => {
  for (const id of ["res.raw.wood_01", "res.raw.stone_01", "res.raw.fiber_01", "res.raw.clay_01"]) {
    const have = economyBalance(s.getRoot(), id);
    if (have < 20) run(s, "economy.grant", { id, n: 20 - have, reason: "test" });
  }
};
const boostCp = (s: Store, as: number) => {
  const need = AS_THRESHOLDS[as]! - s.getRoot().islands[0]!.cp;
  if (need > 0) run(s, "progression.grantCp", { n: need, reason: "test" });
};

describe("görev içeriği", () => {
  it("tanımlar şemadan geçer; öykü görevleri NPC adımlarına sırayla bağlı; ödülsüz", () => {
    const ids = content.withPrefix("qst");
    expect(ids.length).toBeGreaterThanOrEqual(30);
    for (const id of ids) expect(Quest.safeParse(content.get(id)).success, id).toBe(true);
    for (const [npcId, name] of [[LALE, "lale"], ["npc.resident.librarian_01", "selin"], ["npc.resident.builder_01", "zehra"]] as const) {
      const story = content.get<Npc>(npcId)!.story!;
      expect(story.map((s) => s.quest)).toEqual([1, 2, 3, 4, 5].map((n) => `qst.story.${name}_0${n}`));
      for (const s of story) {
        const q = content.get<Quest>(s.quest!)!;
        expect(q.giver).toBe(npcId);
        expect(q.rewards).toEqual([]);
      }
    }
    // The tutorial chain has a single start and is skippable.
    const tutorial = ids.map((id) => content.get<Quest>(id)!).filter((q) => q.kind === "tutorial");
    expect(tutorial.filter((q) => !q.unlock).map((q) => q.id)).toEqual(["qst.tutorial.house_01"]);
    expect(tutorial.every((q) => q.skippable)).toBe(true);
  });
});

describe("öğretici zinciri (gerçek komutlar)", () => {
  function playTutorial(s: Store): void {
    run(s, "economy.grant", { id: SIKKE, n: 3000, reason: "test" });
    top(s);
    expect(entry(s, "qst.tutorial.house_01")).toMatchObject({ status: "active", progress: [0] });
    expect(quest.selectHudQuest(s.getRoot(), content)).toMatchObject({ id: "qst.tutorial.house_01", reason: "tutorial" });

    run(s, "building.build", { id: "bld.home.house_01", pos: [0, 0, 0], yaw: 0 });
    expect(entry(s, "qst.tutorial.house_01")!.status).toBe("claimable");
    expect(quest.selectHudQuest(s.getRoot(), content)).toMatchObject({ id: "qst.tutorial.house_01", reason: "claimable" });
    run(s, "quest.claim", { quest: "qst.tutorial.house_01" });
    expect(entry(s, "qst.tutorial.garden_01")).toBeDefined();

    run(s, "building.build", { id: "bld.nature.garden_01", pos: [-80, 0, 0], yaw: 90 });
    run(s, "quest.claim", { quest: "qst.tutorial.garden_01" });
    expect(entry(s, "qst.tutorial.decor_01")).toMatchObject({ progress: [0] });

    // Three different ornaments; undoing the last one also undoes the progress.
    run(s, "island.placeObject", { ref: "deco.plant.flower_01", pos: [-64, 0, 80], yaw: 0 });
    run(s, "island.placeObject", { ref: "deco.plant.flower_01", pos: [-96, 0, 96], yaw: 0 });
    run(s, "island.placeObject", { ref: "deco.plant.bush_01", pos: [-32, 0, 80], yaw: 0 });
    expect(entry(s, "qst.tutorial.decor_01")!.progress).toEqual([2]);
    run(s, "island.placeObject", { ref: "deco.nature.mushroom_01", pos: [64, 0, 80], yaw: 0 });
    expect(entry(s, "qst.tutorial.decor_01")!.status).toBe("claimable");
    run(s, "history.undo", { stack: "island" });
    expect(entry(s, "qst.tutorial.decor_01")).toMatchObject({ status: "active", progress: [2] });
    run(s, "history.redo", { stack: "island" });
    expect(entry(s, "qst.tutorial.decor_01")!.status).toBe("claimable");
    run(s, "quest.claim", { quest: "qst.tutorial.decor_01" });

    top(s);
    boostCp(s, 2);
    run(s, "building.upgrade", { id: "bld.home.house_01", expectedLevel: 1 });
    expect(entry(s, "qst.tutorial.upgrade_01")!.status).toBe("claimable");
    run(s, "quest.claim", { quest: "qst.tutorial.upgrade_01" });

    // Gathering: tree and rock resource nodes.
    top(s);
    const tree = run(s, "island.placeObject", { ref: "deco.plant.round_tree_01", pos: [0, 0, 80], yaw: 0 });
    const rock = run(s, "island.placeObject", { ref: "deco.nature.rock_01", pos: [32, 0, 80], yaw: 0 });
    const uidOf = (r: typeof tree) => (r.events.find((e) => e.type === "island.objectPlaced")!.data as { uid: number }).uid;
    // Nodes refill through play (docs/24 §3.8): grant effort points.
    run(s, "gather.effort", { n: 60, cat: "craft" });
    for (let i = 0; i < 3; i++) {
      run(s, "gather.collect", { uid: uidOf(tree) });
      run(s, "gather.collect", { uid: uidOf(rock) });
    }
    expect(entry(s, "qst.tutorial.gather_01")!.status).toBe("claimable");
    run(s, "quest.claim", { quest: "qst.tutorial.gather_01" });

    top(s);
    boostCp(s, 3);
    run(s, "building.build", { id: "bld.home.workshop_01", pos: [80, 0, 0], yaw: 0 });
    const planks = economyBalance(s.getRoot(), "res.proc.plank_01");
    run(s, "quest.claim", { quest: "qst.tutorial.workshop_01" });
    // onStart: 3 planks for the bench (the quest carries its own prerequisite, docs/27 §3.2-3).
    expect(economyBalance(s.getRoot(), "res.proc.plank_01")).toBe(planks + 3);
    run(s, "craft.make", { recipe: "rcp.workshop.bench_01" });
    run(s, "quest.claim", { quest: "qst.tutorial.craft_bench_01" });
  }

  it("evden banka: her adım gerçek komutla ilerler, ödüller eksiksiz, kayıt şemadan geçer", () => {
    const s = newFreshStore(content);
    const sikke = () => economyBalance(s.getRoot(), SIKKE);
    const ledger: number[] = [];
    s.onCommit((r, st) => {
      if (r.commands[0]!.type === "quest.claim") ledger.push(economyBalance(st.root, SIKKE));
    });
    playTutorial(s);
    expect(doneIds(s)).toEqual(expect.arrayContaining(["qst.tutorial.house_01", "qst.tutorial.garden_01", "qst.tutorial.decor_01", "qst.tutorial.gather_01", "qst.tutorial.upgrade_01", "qst.tutorial.workshop_01", "qst.tutorial.craft_bench_01"]));
    expect(ledger).toHaveLength(7);
    expect(sikke()).toBeGreaterThan(0);
    expect(SaveRoot.safeParse(s.getRoot()).success).toBe(true);
    expect(QuestState.safeParse(s.getRoot().quests).success).toBe(true);
  });

  it("öğretici adımları atlanınca ödül yine verilir", () => {
    const s = newFreshStore(content);
    run(s, "economy.grant", { id: SIKKE, n: 1, reason: "test" });
    let coins = economyBalance(s.getRoot(), SIKKE);
    const expected = [80, 90, 100, 130, 100, 150, 150];
    const chain = ["house_01", "garden_01", "decor_01", "upgrade_01", "gather_01", "workshop_01", "craft_bench_01"];
    chain.forEach((name, i) => {
      run(s, "quest.skip", { quest: `qst.tutorial.${name}` });
      const now = economyBalance(s.getRoot(), SIKKE);
      expect(now - coins, name).toBe(expected[i]);
      coins = now;
    });
    // The onStart planks of the skipped bench step were granted too.
    expect(economyBalance(s.getRoot(), "res.proc.plank_01")).toBe(3);
    expect(quest.questsOf(s.getRoot()).skipped).toHaveLength(7);
  });

  it("günlük kayıt -> yeniden oynatma bayt-eşit durum (tepkiler yeniden üretilir)", () => {
    const profile = () => createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1_790_000_000_000, seed: 11, contentVersion: "1.0.0", appBuild: 1, manifestHash: "test" });
    const bytes = (root: SaveRoot) => Array.from(encodePayload({ ...toPersisted(root), undo: [] }), (b) => b.toString(16).padStart(2, "0")).join("");
    const a = new Store(createRegistry(), profile(), { dev: true, content });
    const records: TxRecord[] = [];
    a.onCommit((r) => records.push(r));
    playTutorial(a);
    const b = new Store(createRegistry(), profile(), { dev: true, content });
    for (const rec of records) expect(b.replay(rec).ok, `seq ${rec.seq}`).toBe(true);
    expect(bytes(b.getRoot())).toBe(bytes(a.getRoot()));
  });
});

describe("NPC öyküsü ve görev", () => {
  it("öykü adımı NPC'de ilerleyince görev 'claimable'; teslim ek ödül vermez; sonraki öykü görevi açılır", () => {
    const s = newGameStore(content);
    run(s, "economy.grant", { id: SIKKE, n: 100, reason: "test" });
    const t = internId(s.getRoot(), CAFE);
    s.reset({ ...t.root, buildings: [...t.root.buildings, { objectUid: 999_999, defIx: t.ix, level: 1 }], islands: t.root.islands.map((i) => ({ ...i, level: 6 })) });
    run(s, "npc.unlock", { npc: LALE });
    expect(entry(s, "qst.story.lale_01")).toMatchObject({ status: "active" });
    expect(entry(s, "qst.build.cafe_01")!.status).toBe("claimable"); // retroactively fair
    const before = economyBalance(s.getRoot(), SIKKE);
    run(s, "npc.advanceStory", { npc: LALE, island: 0 });
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(before + 150); // the NPC gave the reward
    expect(entry(s, "qst.story.lale_01")!.status).toBe("claimable");
    const mid = economyBalance(s.getRoot(), SIKKE);
    run(s, "quest.claim", { quest: "qst.story.lale_01" });
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(mid);
    expect(entry(s, "qst.story.lale_02")).toMatchObject({ status: "active", progress: [0, 0] });
  });
});

describe("görev doğrulayıcısı (V-Q*)", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const defsDir = join(here, "..", "..", "content", "defs");
  let sources: SourceDef[];
  beforeAll(() => {
    sources = loadSources(defsDir);
  });

  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  /** Changes the definition with the given ID and validates it; returns the rule codes. */
  function rulesAfter(edit: Record<string, (d: Record<string, unknown>) => void>, extra: SourceDef[] = []): string[] {
    const list = sources.map((s) => {
      const d = s.data as Record<string, unknown>;
      const fn = edit[d["id"] as string];
      if (!fn) return s;
      const c = clone(d);
      fn(c);
      return { file: s.file, data: c };
    });
    return validateDefs([...list, ...extra]).issues.map((i) => i.rule);
  }
  const Q = "qst.craft.plank_01";
  const steps = (d: Record<string, unknown>) => d["steps"] as Array<{ id: string; objectives: Array<Record<string, unknown>>; rewards?: unknown[] }>;

  it("gerçek içerik temiz", () => {
    expect(validateDefs(sources).issues).toEqual([]);
  });

  it("kimlik, etiket, adım, kip ve ad anahtarı kuralları", () => {
    expect(rulesAfter({ [Q]: (d) => (d["nameKey"] = "qst.craft.other_01.name") })).toContain("V-Q05");
    expect(rulesAfter({ [Q]: (d) => (steps(d)[0]!.objectives[0]!["id"] = "deco.seat.bench_01") })).toContain("V-Q01");
    expect(rulesAfter({ [Q]: (d) => (steps(d)[0]!.objectives[0]!["tag"] = "yokboyleetiket") })).toContain("V-Q03");
    expect(rulesAfter({ [Q]: (d) => (steps(d)[0]!.objectives[0]!["mode"] = "state") })).toContain("V-Q08");
    expect(rulesAfter({ [Q]: (d) => d["steps"] = [...steps(d), clone(steps(d)[0]!)] })).toContain("V-Q02");
    expect(rulesAfter({ [Q]: (d) => (d["skippable"] = true) })).toContain("V-Q06");
    expect(rulesAfter({ [Q]: (d) => (d["repeat"] = "pool") })).toContain("V-Q07");
  });

  it("ödül kuralları: hayvan, Eğilim XP ve CP yasak; İnci yalnızca hikaye sonu", () => {
    expect(rulesAfter({ [Q]: (d) => (d["rewards"] = [{ kind: "pet", id: "deco.seat.bench_01" }]) })).toContain("V-Q04");
    expect(rulesAfter({ [Q]: (d) => (d["rewards"] = [{ kind: "affinity_xp", affinity: "curious", n: 5 }]) })).toContain("V-Q04");
    expect(rulesAfter({ [Q]: (d) => (d["rewards"] = [{ kind: "cp", n: 5 }]) })).toContain("V-Q04");
    expect(rulesAfter({ [Q]: (d) => (d["rewards"] = [{ kind: "currency", id: "cur.premium.inci_01", n: 5 }]) })).toContain("V-Q04");
    expect(rulesAfter({ [Q]: (d) => (d["rewards"] = [{ kind: "recipe", id: "res.raw.wood_01" }]) })).toContain("V-Q04");
  });

  it("kilit döngüsü ve öykü bağı", () => {
    expect(
      rulesAfter({
        "qst.tutorial.house_01": (d) => (d["unlock"] = { type: "quest_done", id: "qst.tutorial.craft_bench_01" }),
      }),
    ).toContain("V-Q09");
    expect(rulesAfter({ "qst.story.lale_03": (d) => (d["rewards"] = [{ kind: "currency", id: SIKKE, n: 10 }]) })).toContain("V-Q10");
    expect(rulesAfter({ "qst.story.lale_03": (d) => (d["giver"] = "npc.resident.librarian_01") })).toContain("V-Q10");
    // An unlinked story quest.
    const orphan: SourceDef = { file: "qst/qst.story.lale_09.json", data: { ...clone(sources.find((s) => (s.data as { id: string }).id === "qst.story.lale_05")!.data as object), id: "qst.story.lale_09", nameKey: "qst.story.lale_09.name" } };
    expect(rulesAfter({}, [orphan])).toContain("V-Q10");
  });
});
