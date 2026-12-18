import type { Condition, SaveRoot } from "@minik/schema";
import { describe, expect, it } from "vitest";
import type { ContentLookup } from "../ports";
import { createProfile } from "../state/profile";
import { CONDITION_DEPTH_MAX, conditionDepth, countPlaced, dayPhaseOf, evalCondition } from "./index";

const DEFS: Record<string, { tags: string[] }> = {
  "deco.seat.bench_01": { tags: ["seat", "bench"] },
  "deco.seat.chair_01": { tags: ["seat", "chair"] },
  "deco.plant.flower_01": { tags: ["plant"] },
  "bld.home.house_01": { tags: ["building"] },
};
const content: ContentLookup = { get: <T>(id: string) => DEFS[id] as T | undefined, rule: () => undefined };

function base(): SaveRoot {
  return createProfile({
    playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70",
    deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
    createdAt: 1,
    seed: 3,
    contentVersion: "1.0.0",
    appBuild: 1,
    manifestHash: "t",
  });
}

/** Small helper that adds to the ID table and returns the index (state is built by hand in tests). */
function ix(root: SaveRoot, id: string): [SaveRoot, number] {
  const i = root.idTable.indexOf(id);
  if (i >= 0) return [root, i];
  return [{ ...root, idTable: [...root.idTable, id] }, root.idTable.length];
}

function withObjects(root: SaveRoot, refs: Array<string | number>, extra: Record<string, { zone: number }> = {}): SaveRoot {
  let r = root;
  const objects: SaveRoot["islands"][number]["objects"] = [];
  refs.forEach((ref, k) => {
    let refIx: number;
    if (typeof ref === "number") refIx = ref;
    else [r, refIx] = ix(r, ref);
    objects.push([k + 1, refIx, 0, 0, 0, 0, 0, 4, 4, 4, 0, 0, 0, 0]);
  });
  return { ...r, islands: r.islands.map((i, n) => (n === 0 ? { ...i, objects, objectExtra: extra } : i)) };
}

const ev = (root: SaveRoot, c: Condition) => evalCondition(root, c, content);

describe("koşul dili: birleştiriciler ve derinlik", () => {
  it("all/any/not; koşul yoksa açık", () => {
    const r = base();
    const t: Condition = { type: "as_gte", value: 1 };
    const f: Condition = { type: "as_gte", value: 2 };
    expect(evalCondition(r, undefined, content)).toBe(true);
    expect(ev(r, { type: "all", of: [t, t] })).toBe(true);
    expect(ev(r, { type: "all", of: [t, f] })).toBe(false);
    expect(ev(r, { type: "any", of: [f, t] })).toBe(true);
    expect(ev(r, { type: "any", of: [f, f] })).toBe(false);
    expect(ev(r, { type: "not", of: f })).toBe(true);
  });

  it(`derinlik ${CONDITION_DEPTH_MAX}'ü aşan düğüm false (çökme yok)`, () => {
    const r = base();
    const leaf: Condition = { type: "as_gte", value: 1 };
    const d3: Condition = { type: "all", of: [{ type: "any", of: [leaf] }] };
    const d4: Condition = { type: "all", of: [{ type: "any", of: [{ type: "all", of: [leaf] }] }] };
    expect(conditionDepth(d3)).toBe(3);
    expect(conditionDepth(d4)).toBe(4);
    expect(ev(r, d3)).toBe(true);
    expect(ev(r, d4)).toBe(false);
  });

  it("bilinmeyen tip false", () => {
    expect(ev(base(), { type: "uzay_gemisi" } as unknown as Condition)).toBe(false);
  });
});

describe("koşul dili: durum tipleri", () => {
  it("as_gte, parcels_gte", () => {
    let r = base();
    expect(ev(r, { type: "parcels_gte", value: 4 })).toBe(true);
    expect(ev(r, { type: "parcels_gte", value: 5 })).toBe(false);
    r = { ...r, islands: r.islands.map((i) => ({ ...i, level: 7 })) };
    expect(ev(r, { type: "as_gte", value: 7 })).toBe(true);
    expect(ev(r, { type: "as_gte", value: 8 })).toBe(false);
  });

  it("progress_gte: Emek Puanı + CP / 5", () => {
    let r = base();
    expect(ev(r, { type: "progress_gte", value: 1 })).toBe(false);
    r = { ...r, inventory: { ...r.inventory, effort: { total: 30, work: 0, acc: {} } }, islands: r.islands.map((i) => ({ ...i, cp: 99 })) };
    expect(ev(r, { type: "progress_gte", value: 49 })).toBe(true);
    expect(ev(r, { type: "progress_gte", value: 50 })).toBe(false);
  });

  it("building: kurulu, seviye, uzmanlık", () => {
    let r = base();
    const c: Condition = { type: "building", id: "bld.home.house_01" };
    expect(ev(r, c)).toBe(false);
    const [r1, i] = ix(r, "bld.home.house_01");
    r = r1;
    r = { ...r, buildings: [{ objectUid: 9, defIx: i, level: 2, spec: "cosy" }] };
    expect(ev(r, c)).toBe(true);
    expect(ev(r, { ...c, level: 2 })).toBe(true);
    expect(ev(r, { ...c, level: 3 })).toBe(false);
    expect(ev(r, { ...c, spec: "cosy" })).toBe(true);
    expect(ev(r, { ...c, spec: "grand" })).toBe(false);
  });

  it("research, recipe_owned, quest_done, entitlement (defIx kümeleri)", () => {
    let r = base();
    const cs: Condition[] = [
      { type: "research", id: "research.yapi.kule_01" },
      { type: "recipe_owned", id: "rcp.deco.bench_01" },
      { type: "quest_done", id: "qst.tutorial.house_01" },
      { type: "entitlement", id: "pur.pack.founder_01" },
    ];
    for (const c of cs) expect(ev(r, c)).toBe(false);
    const add = (id: string) => {
      const [nr, n] = ix(r, id);
      r = nr;
      return n;
    };
    const a = add("research.yapi.kule_01");
    const b = add("rcp.deco.bench_01");
    const q = add("qst.tutorial.house_01");
    const e = add("pur.pack.founder_01");
    r = {
      ...r,
      research: { done: [a] },
      inventory: { ...r.inventory, recipes: [b] },
      quests: { ...r.quests, done: [q] },
      wallet: { ...r.wallet, entitlements: [{ id: e, source: "store", at: 0 }] },
    };
    for (const c of cs) expect(ev(r, c)).toBe(true);
  });

  it("placed: kimlik, etiket, bölge etiketi; yaratım yalnızca süzgeçsiz sayılır", () => {
    let r = withObjects(base(), ["deco.seat.bench_01", "deco.seat.chair_01", "deco.seat.chair_01", -5], { "1": { zone: 301 } });
    r = { ...r, islands: r.islands.map((i) => ({ ...i, zones: [{ id: 301, tag: "garden" }] })) };
    expect(ev(r, { type: "placed", tag: "seat", count: 3 })).toBe(true);
    expect(ev(r, { type: "placed", tag: "seat", count: 4 })).toBe(false);
    expect(ev(r, { type: "placed", id: "deco.seat.chair_01", count: 2 })).toBe(true);
    expect(ev(r, { type: "placed", tag: "seat", zoneTag: "garden", count: 1 })).toBe(true);
    expect(ev(r, { type: "placed", tag: "seat", zoneTag: "garden", count: 2 })).toBe(false);
    expect(countPlaced(r, content, {})).toBe(4);
    expect(countPlaced(r, content, { tag: "seat", distinct: true })).toBe(2);
  });

  it("collection_page, affinity_gte, creations_gte, pet_owned, event_active (gevşek dallar)", () => {
    let r = base();
    const cs: Condition[] = [
      { type: "collection_page", id: "col.book.shore_01", page: 2 },
      { type: "affinity_gte", affinity: "curious", value: 3 },
      { type: "creations_gte", value: 1, minParts: 3 },
      { type: "pet_owned", id: "pet.cat.tabby_01" },
      { type: "event_active", id: "evt.spring.bloom_01" },
    ];
    for (const c of cs) expect(ev(r, c)).toBe(false);
    const add = (id: string) => {
      const [nr, n] = ix(r, id);
      r = nr;
      return n;
    };
    const col = add("col.book.shore_01");
    const pet = add("pet.cat.tabby_01");
    const evt = add("evt.spring.bloom_01");
    r = {
      ...r,
      collections: { found: [], pagesClaimed: [col] },
      character: { affinities: { curious: { level: 3, xp: 70 } } },
      creations: [{ id: 1, state: "finished", parts: [[], [], []] }, { id: 2, state: "draft", parts: [[], [], [], []] }] as unknown as SaveRoot["creations"],
      pets: [{ defIx: pet, owned: true, friendship: { step: 3, progress: [] }, bond: 0, accessories: {}, colors: [] }],
      events: { instances: [{ defIx: evt, year: 2027, state: "active", shop: [], converted: false }] },
    };
    for (const c of cs) expect(ev(r, c)).toBe(true);
    // MEMORY instance: counts as unlocked only with `memory: true` (memory chain).
    r = { ...r, events: { instances: [{ defIx: evt, year: 2027, state: "memory", shop: [], converted: true }] } };
    expect(ev(r, { type: "event_active", id: "evt.spring.bloom_01" })).toBe(false);
    expect(ev(r, { type: "event_active", id: "evt.spring.bloom_01", memory: true })).toBe(true);
    expect(ev(r, { type: "creations_gte", value: 2 })).toBe(false);
    expect(ev(r, { type: "affinity_gte", affinity: "curious", value: 4 })).toBe(false);
  });

  it("flag, day_phase, weather, season", () => {
    let r = base();
    expect(ev(r, { type: "flag", key: "tut.first_place" })).toBe(false);
    expect(ev(r, { type: "weather", kind: "clear" })).toBe(false); // false if the branch is missing
    expect(ev(r, { type: "season", season: "spring" })).toBe(false);
    expect(dayPhaseOf(r)).toBe("sunrise");
    r = {
      ...r,
      player: { ...r.player, flags: { "tut.first_place": true } },
      meta: { ...r.meta, clock: { ...r.meta.clock, cycleMs: 30 * 60 * 1000, weatherOverride: "rain" } },
      world: { season: "spring" },
    };
    expect(ev(r, { type: "flag", key: "tut.first_place" })).toBe(true);
    expect(ev(r, { type: "day_phase", phase: "night" })).toBe(true);
    expect(ev(r, { type: "weather", kind: "rain" })).toBe(true);
    expect(ev(r, { type: "season", season: "spring" })).toBe(true);
    r = { ...r, meta: { ...r.meta, clock: { ...r.meta.clock, phaseOverride: "day" } } };
    expect(ev(r, { type: "day_phase", phase: "day" })).toBe(true);
  });
});
