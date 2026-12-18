import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ContentDb } from "@minik/content";
import { AS_THRESHOLDS, economyBalance, gatherNodes, market, npc, type Store } from "@minik/core";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newFreshStore, newGameStore } from "./content-fixture";

/**
 * The economy loop, end to end (docs/24, docs/61): new profile, player commands only, real content.
 * There is no `economy.grant`, `debug` source or duplicate reward anywhere; currency and materials come only from
 * the game's own earning paths. A "no way to earn currency" dead end breaks this test.
 */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
}, 120_000);

const SIKKE = "cur.soft.sikke_01";
const ILHAM = "cur.unlock.ilham_01";
const WOOD = "res.raw.wood_01";
const STONE = "res.raw.stone_01";
const FIBER = "res.raw.fiber_01";
const CLAY = "res.raw.clay_01";
const PLANK = "res.proc.plank_01";

const HOUSE = "bld.home.house_01";
const GARDEN = "bld.nature.garden_01";
const WORKSHOP = "bld.home.workshop_01";
const STORAGE = "bld.home.storage_01";
const CAFE = "bld.community.cafe_01";

type Pos = [number, number, number];

/** Player: commands are the only entry point; every command is counted (action count instead of time, K15). */
class Player {
  readonly s: Store;
  commands = 0;
  readonly log: string[] = [];
  private slot = 0;
  constructor(readonly content: ContentDb) {
    this.s = newFreshStore(content);
  }

  do(type: string, payload: unknown): { ok: true } | { ok: false; code: string } {
    const r = this.s.dispatch({ type, payload } as never);
    this.commands++;
    this.log.push(`${type} ${JSON.stringify(payload).slice(0, 60)} -> ${r.ok ? "ok" : r.code}`);
    return r.ok ? { ok: true } : { ok: false, code: r.code };
  }
  must(type: string, payload: unknown): void {
    const r = this.do(type, payload);
    if (!r.ok) throw new Error(`${type} ${JSON.stringify(payload)} reddedildi: ${r.code}\n${this.state()}`);
  }
  bal = (id: string) => economyBalance(this.s.getRoot(), id);
  get as() {
    return this.s.getRoot().islands[0]!.level;
  }
  get cp() {
    return this.s.getRoot().islands[0]!.cp;
  }
  state(): string {
    const q = this.s.getRoot().quests.active.map((e) => `${e.id.replace("qst.", "")}:${e.status}`).join(",");
    return `AS ${this.as} CP ${this.cp} Sikke ${this.bal(SIKKE)} odun ${this.bal(WOOD)} tas ${this.bal(STONE)} lif ${this.bal(FIBER)} kil ${this.bal(CLAY)} tahta ${this.bal(PLANK)} | ${q}\nson: ${this.log.slice(-6).join(" | ")}`;
  }
  questActive(id: string): boolean {
    return this.s.getRoot().quests.active.some((e) => e.id === id);
  }
  has(id: string): boolean {
    const ix = this.s.getRoot().idTable.indexOf(id);
    return ix >= 0 && this.s.getRoot().buildings.some((b) => b.defIx === ix);
  }
  level(id: string): number {
    const ix = this.s.getRoot().idTable.indexOf(id);
    return this.s.getRoot().buildings.find((b) => b.defIx === ix)?.level ?? 0;
  }
  /** Cost of a building's next level (build or upgrade). */
  nextCost(id: string): Record<string, number> {
    const def = this.content.get<{ levels: { cost?: { currencies?: { id: string; n: number }[]; materials?: { id: string; n: number }[] } }[] }>(id)!;
    const lv = def.levels[this.level(id)];
    const out: Record<string, number> = {};
    for (const a of [...(lv?.cost?.currencies ?? []), ...(lv?.cost?.materials ?? [])]) out[a.id] = a.n;
    return out;
  }
  /** All quests ready to hand in (the player taps the quest bubble). */
  claimAll(): number {
    let n = 0;
    for (;;) {
      const e = this.s.getRoot().quests.active.find((x) => x.status === "claimable");
      if (!e) return n;
      this.must("quest.claim", { quest: e.id });
      n++;
    }
  }
  /** Next free, non-overlapping decor spot (grid). */
  nextSpot(): Pos {
    const k = this.slot++;
    return [-108 + (k % 10) * 24, 0, 48 + Math.floor(k / 10) * 24];
  }
  build(id: string, pos: Pos): void {
    this.must("building.build", { id, pos, yaw: 0 });
    this.claimAll();
  }
  upgrade(id: string): { ok: true } | { ok: false; code: string } {
    const r = this.do("building.upgrade", { id, expectedLevel: this.level(id) });
    if (r.ok) this.claimAll();
    return r;
  }
  place(ref: string): { ok: true } | { ok: false; code: string } {
    const r = this.do("island.placeObject", { ref, pos: this.nextSpot(), yaw: 0 });
    if (r.ok) this.claimAll();
    return r;
  }
  /** Gathers the first resource node that has charge (of the requested type, or any). */
  gather(res?: string): boolean {
    const root = this.s.getRoot();
    for (const n of gatherNodes(root, this.content, 0)) {
      if (res && n.res !== res) continue;
      if ((root.inventory.nodes[n.key] ?? 0) <= 0) continue;
      const bld = n.key.includes("#");
      const r = this.do("gather.collect", bld ? { uid: n.uid, res: n.res, k: Number(n.key.split("#")[2]) } : { uid: n.uid });
      if (r.ok) {
        this.claimAll();
        return true;
      }
    }
    return false;
  }
  /** Creation: the `k`th Creation, k + 3 blocks (a different multiset of parts); Finish. Core grants CP/EP. */
  makeCreation(k: number): { ok: true } | { ok: false; code: string } {
    const before = this.s.getRoot().creations.length;
    const c = this.do("creation.create", { maxParts: 40 });
    if (!c.ok) return c;
    const id = this.s.getRoot().creations[before]!.id;
    for (let i = 0; i < k + 3; i++) {
      const r = this.do("creation.addPart", { creation: id, ref: "part.prim.block_01", pos: [8 + (i % 7) * 16, Math.floor(i / 7) * 16, 64], yaw: 0 });
      if (!r.ok) return r;
    }
    const f = this.do("creation.finish", { creation: id });
    if (f.ok) this.claimAll();
    return f;
  }
  debugDecor(): string {
    const root = this.s.getRoot();
    const seen = new Set(root.islands[0]!.uniqueSeen.map((ix) => root.idTable[ix]));
    const out: string[] = [];
    for (const id of this.content.withPrefix("deco")) {
      const d = this.content.get<{ recipe?: string; pack?: string; linear?: unknown }>(id)!;
      if (seen.has(id) || id.startsWith("deco.event.") || !d.recipe) continue;
      const r = this.content.get<{ inputs: { id: string; n: number }[]; coin?: number }>(d.recipe)!;
      const miss = r.inputs.filter((i) => this.bal(i.id) < i.n).map((i) => `${i.id.split(".").pop()}${i.n}`);
      out.push(`${id.replace("deco.", "")}[${r.inputs.map((i) => `${i.id.split(".").pop()}${i.n}`).join("+")}+${r.coin ?? 0}]${miss.length ? " EKSIK " + miss.join(",") : ""}${d.linear ? " lineer" : ""}`);
    }
    return out.slice(0, 12).join("; ");
  }
  /** The cheapest decor in the catalog not yet placed (whose cost is affordable right now). */
  cheapestNewDecor(reserve: Record<string, number> = {}): string | undefined {
    const root = this.s.getRoot();
    const seen = new Set(root.islands[0]!.uniqueSeen.map((ix) => root.idTable[ix]));
    let best: { id: string; cost: number } | undefined;
    for (const id of this.content.withPrefix("deco")) {
      const d = this.content.get<{ id: string; recipe?: string; pack?: string; linear?: unknown; variantOf?: string; cpValue?: number; spatial?: { placementRule?: string } }>(id)!;
      if (d.spatial?.placementRule !== "ground") continue;
      // Variants (variantOf) grant no CP; family roots are chosen for progress.
      if (seen.has(d.id) || id.startsWith("deco.event.") || !d.recipe || d.linear || d.variantOf || !d.cpValue) continue;
      const r = this.content.get<{ inputs: { id: string; n: number }[]; coin?: number }>(d.recipe);
      if (!r) continue;
      if (r.inputs.some((i) => this.bal(i.id) - (reserve[i.id] ?? 0) < i.n) || this.bal(SIKKE) - (reserve[SIKKE] ?? 0) < (r.coin ?? 0)) continue;
      const cost = r.inputs.reduce((s, i) => s + i.n, 0) + (r.coin ?? 0);
      if (!best || cost < best.cost) best = { id: d.id, cost };
    }
    return best?.id;
  }
}

describe("başlangıç parası: çift verilme yok (docs/66 satır 45, docs/24 §3.5)", () => {
  type Reward = { kind: string; id?: string; n?: number }[];
  const sikkeOf = (rw: Reward | undefined) => (rw ?? []).filter((r) => r.kind === "currency" && r.id === SIKKE).reduce((a, r) => a + (r.n ?? 0), 0);

  it("yeni cüzdan boş; sandık ve öğretici adımları Sikke vermez; Sikke yalnızca ev görevinin onStart hediyesidir", () => {
    const p = new Player(content);
    expect(p.bal(SIKKE)).toBe(0);
    expect(p.s.getRoot().wallet.ledger).toEqual([]);
    // All tutorial steps (including the chest) are finished: their rewards can only be CP, Coins 0.
    for (const id of content.withPrefix("tut")) {
      const d = content.get<{ id: string; reward?: { cp?: number; coins?: number } }>(id)!;
      expect(d.reward?.coins ?? 0, id).toBe(0);
      p.must("tutorial.finish", { id: d.id, state: "done", ...(d.reward?.cp ? { cp: d.reward.cp } : {}) });
    }
    // Gift: the house quest starts with the tutorial flow (onStart) and grants 200; chest + gift does not become 400.
    expect(p.bal(SIKKE)).toBe(200);
    p.build(HOUSE, [0, 0, 0]);
    const house = content.get<{ onStart?: Reward; rewards?: Reward }>("qst.tutorial.house_01")!;
    expect(sikkeOf(house.onStart)).toBe(200);
    expect(p.bal(SIKKE)).toBe(sikkeOf(house.onStart) + sikkeOf(house.rewards));
  });

  it("öğretici görev zincirinin toplam Sikke'si planla aynı: hediye 200 + ödüller 800 = 1.000", () => {
    let total = 0;
    for (const id of content.withPrefix("qst").filter((id) => id.startsWith("qst.tutorial."))) {
      const q = content.get<{ onStart?: Reward; rewards?: Reward }>(id)!;
      total += sikkeOf(q.onStart) + sikkeOf(q.rewards);
    }
    expect(total).toBe(1000);
    // No other tutorial quest/step grants starting currency: the only onStart that grants Coins is in the house quest.
    const starters = content.withPrefix("qst").filter((id) => sikkeOf(content.get<{ onStart?: Reward }>(id)!.onStart) > 0);
    expect(starters).toEqual(["qst.tutorial.house_01"]);
  });
});

describe("ekonomi döngüsü: yeni profil, ilk 30 dakika", () => {
  it("Ev, Bahçe, Atölye, Kafe kurulur; dekor alınır; yükseltme yapılır; çıkmaz yok", () => {
    const p = new Player(content);
    // 1) House and Garden are free; the first quest brings the starter gift (Coins + materials).
    expect(p.bal(SIKKE)).toBe(0);
    p.build(HOUSE, [0, 0, 0]);
    expect(p.bal(SIKKE)).toBeGreaterThan(0);
    expect(p.bal(WOOD)).toBeGreaterThan(0);
    p.build(GARDEN, [-80, 0, 0]);
    // 2) Tutorial chain: 3 decor -> House L2 -> gather -> Workshop -> bench.
    for (const ref of ["deco.plant.round_tree_01", "deco.nature.rock_01", "deco.seat.bench_01"]) expect(p.place(ref)).toEqual({ ok: true });
    expect(p.upgrade(HOUSE)).toEqual({ ok: true });
    expect(p.level(HOUSE)).toBe(2);
    expect(p.as).toBeGreaterThanOrEqual(2);
    // eco2: House + Garden + House L2 leave it at AS 2; for AS 3 new decor is placed (the Workshop cost is reserved).
    for (let i = 0; i < 60 && p.as < 3; i++) {
      p.claimAll();
      if (p.gather()) continue;
      const d = p.cheapestNewDecor({ [WOOD]: 8, [STONE]: 6 });
      if (!d || !p.place(d).ok) break;
    }
    expect(p.as).toBeGreaterThanOrEqual(3);
    // 3) Workshop (AS 3).
    p.build(WORKSHOP, [80, 0, 0]);
    expect(p.has(WORKSHOP)).toBe(true);
    // 4) Goals: the bot reserves the cost of the next goal; builds it if affordable, otherwise tries an earning action.
    type Goal = { name: string; id: string; kind: "build" | "upgrade"; minAs: number; pos?: Pos; done: () => boolean };
    const goals: Goal[] = [
      { name: "Depo", id: STORAGE, kind: "build", minAs: 4, pos: [-80, 0, -80], done: () => p.has(STORAGE) },
      { name: "Bahçe L2", id: GARDEN, kind: "upgrade", minAs: 4, done: () => p.level(GARDEN) >= 2 },
      { name: "Kafe", id: CAFE, kind: "build", minAs: 5, pos: [80, 0, -80], done: () => p.has(CAFE) },
    ];
    const missing = (cost: Record<string, number>) => Object.entries(cost).filter(([id, n]) => p.bal(id) < n);
    let guard = 0;
    let creations = 0;
    while (!goals.every((g) => g.done()) && guard++ < 400) {
      p.claimAll();
      const next = goals.find((g) => !g.done())!;
      const cost = p.nextCost(next.id);
      if (p.as >= next.minAs && missing(cost).length === 0) {
        if (next.kind === "build") p.build(next.id, next.pos!);
        else expect(p.upgrade(next.id)).toEqual({ ok: true });
        continue;
      }
      // tutorial bench quest: the recipe is made at the workbench, the ready copy is placed
      if (p.questActive("qst.tutorial.craft_bench_01") && p.bal(PLANK) >= 3 && p.do("craft.make", { recipe: "rcp.workshop.bench_01", qty: 1 }).ok) {
        p.place("deco.seat.bench_01");
        p.claimAll();
        continue;
      }
      // produce at the Workshop if a processed material is missing
      const lack = missing(cost).map(([id]) => id);
      if (lack.includes(PLANK) && p.bal(WOOD) >= 2 && p.do("craft.make", { recipe: "rcp.process.plank_01", qty: 1 }).ok) continue;
      // earning: a charged resource node, then new decor that does not touch materials reserved for costs
      if (p.gather()) continue;
      const { [SIKKE]: _skip, ...matsOnly } = cost;
      const d = p.cheapestNewDecor(matsOnly);
      if (d && p.place(d).ok) continue;
      // Creative path (docs/24 §3.1): if no decor can be bought the player finishes a Creation; CP and EP come from core.
      if (creations < 6 && p.makeCreation(creations).ok) {
        creations++;
        continue;
      }
      try {
        writeFileSync(join(tmpdir(), "minik-stuck.txt"), `${p.debugDecor()}\n${p.log.join("\n")}`);
      } catch {
        /* if the diagnostics file cannot be written, the original error is still thrown */
      }
      throw new Error(`ÇIKMAZ (${next.name} bekleniyor, ${guard}. tur, eksik ${JSON.stringify(missing(cost))})\n${p.state()}`);
    }
    expect(goals.every((g) => g.done()), p.state()).toBe(true);
    expect(p.as).toBeGreaterThanOrEqual(5);
    expect(creations).toBeLessThanOrEqual(6);
    expect(p.commands).toBeLessThanOrEqual(220);
    // decor bought (number of unique types), building exists
    expect(p.s.getRoot().islands[0]!.uniqueSeen.length).toBeGreaterThanOrEqual(8);

    // 5) Café built: a resident arrives; a request arrives and earns Coins on completion (earning path: NPC request).
    const cook = "npc.resident.cook_01";
    for (const id of npc.npcUnlockable(p.s.getRoot(), content, [cook])) p.must("npc.unlock", { npc: id });
    const keep = { [WOOD]: 6, [STONE]: 4, [FIBER]: 4 }; // materials are reserved for the request
    for (let i = 0; i < 60 && !npc.npcOfferDue(p.s.getRoot()); i++) {
      if (p.gather()) continue;
      const d = p.cheapestNewDecor(keep);
      if (d) p.place(d);
      else p.do("quest.pin", { quest: null }); // an action that spends nothing
    }
    p.must("npc.offerRequest", {});
    const bubble = npc.npcOpenRequests(p.s.getRoot(), content)[0]!;
    expect(bubble).toBeDefined();
    // The reward depends on AS; placement CP can raise AS: the expected reward is read from the bubble at completion time.
    const rewardNow = (): number => npc.npcOpenRequests(p.s.getRoot(), content).find((r) => r.rid === bubble.rid)!.reward.coin;
    let before = p.bal(SIKKE);
    let expected = rewardNow();
    // the requested item: gathered until its cost is covered (without charge the request waits, not a dead end)
    let done = p.do("npc.completeRequest", { rid: bubble.rid });
    for (let i = 0; i < 30 && !done.ok; i++) {
      // the request wants a spot near the building: free spots around the Café are tried
      const near: Pos[] = [[112, 0, -80], [48, 0, -80], [80, 0, -112], [112, 0, -112], [48, 0, -112], [112, 0, -48]];
      const spot = near[i % near.length]!;
      if (!p.do("island.placeObject", { ref: bubble.picture, pos: spot, yaw: 0 }).ok) p.gather();
      before = p.bal(SIKKE);
      expected = rewardNow();
      done = p.do("npc.completeRequest", { rid: bubble.rid });
    }
    expect(done, `${bubble.id} ${bubble.picture} ${p.state()}`).toEqual({ ok: true });
    expect(p.bal(SIKKE)).toBe(before + expected);
  });
});

/** Earning and spending paths: prerequisites (AS, building) are set up by cheating; earn/spend commands are player commands. */
describe("ekonomi döngüsü: ileri kazanç ve harcama yolları", () => {
  const sys = (s: Store, type: string, payload: unknown) => {
    const r = s.dispatch({ type, payload } as never, "system");
    if (!r.ok) throw new Error(`${type}: ${r.code}`);
  };
  const setup = (as: number): Store => {
    const s = newGameStore(content);
    sys(s, "progression.grantCp", { n: AS_THRESHOLDS[as]!, reason: "test" });
    for (const id of [SIKKE, WOOD, STONE, FIBER, CLAY, "res.raw.metal_01", PLANK, "res.proc.cloth_01", "res.proc.brick_01"]) sys(s, "economy.grant", { id, n: id === SIKKE ? 30_000 : 3000, reason: "test" });
    return s;
  };
  const bal = (s: Store, id: string) => economyBalance(s.getRoot(), id);
  const ok = (s: Store, type: string, payload: unknown) => {
    const r = s.dispatch({ type, payload } as never);
    expect(r.ok, `${type} ${JSON.stringify(payload)} ${r.ok ? "" : r.code}`).toBe(true);
  };

  it("Pazar: malzeme satmak Sikke kazandırır; Sikke ile malzeme ve tüccar tarifi alınır", () => {
    const s = setup(15);
    ok(s, "building.build", { id: "bld.community.market_01", pos: [80, 0, 0], yaw: 0 });
    const a = bal(s, SIKKE);
    ok(s, "market.sell", { id: WOOD, n: 20 });
    expect(bal(s, SIKKE)).toBeGreaterThan(a);
    const b = bal(s, SIKKE);
    expect(b).toBeGreaterThan(0);
    ok(s, "building.upgrade", { id: "bld.community.market_01", expectedLevel: 1 });
    const offer = market.traderOffer(s.getRoot(), content)[0]!;
    const c = bal(s, SIKKE);
    ok(s, "market.buy", { id: offer.id, n: 1 });
    expect(bal(s, SIKKE)).toBe(c - offer.price);
  });

  it("Pazar kozmetik paketi: AS'ye göre fiyatlı, tekrar alınır, tarifle tüketilir (A5 yutağı)", () => {
    const s = setup(17);
    ok(s, "building.build", { id: "bld.community.market_01", pos: [80, 0, 0], yaw: 0 });
    ok(s, "building.upgrade", { id: "bld.community.market_01", expectedLevel: 1 });
    // L3 "order": needs tier II research (Library L2, Life branch).
    ok(s, "building.build", { id: "bld.knowledge.library_01", pos: [0, 0, -80], yaw: 0 });
    ok(s, "building.upgrade", { id: "bld.knowledge.library_01", expectedLevel: 1 });
    s.dispatch({ type: "economy.grant", payload: { id: ILHAM, n: 400, reason: "test" } } as never, "system");
    ok(s, "research.unlock", { id: "research.yasam.bulusma_01" });
    ok(s, "research.unlock", { id: "research.yasam.istek_01" });
    ok(s, "building.upgrade", { id: "bld.community.market_01", expectedLevel: 2 });
    const PAINT = "res.proc.paint_01";
    const unit = market.buyUnit(content, s.getRoot(), PAINT);
    // 5 * g(17) * 2: scales with AS (docs/24 §3.5, §3.10).
    expect(unit).toBeGreaterThan(market.buyUnit(content, setup(5).getRoot(), PAINT));
    const before = bal(s, SIKKE);
    ok(s, "market.buy", { id: PAINT, n: 3 });
    expect(bal(s, SIKKE)).toBe(before - unit * 3);
    expect(bal(s, PAINT)).toBe(3);
    // Repeatable: a second purchase in the same cycle also succeeds; shelf limit is 48 per cycle.
    ok(s, "market.buy", { id: PAINT, n: 2 });
    const r = s.dispatch({ type: "market.buy", payload: { id: PAINT, n: 48 } } as never);
    expect(r.ok).toBe(false);
    // The bundle is consumed by a recipe; no pay-to-win advantage (Coins only).
    ok(s, "craft.make", { recipe: "rcp.cosm.paint_01", qty: 1 });
    expect(bal(s, PAINT)).toBe(4);
  });

  it("parsel: AS kapısı ve bedel Sikke + malzeme harcar; keşif Sikke kazandırır", () => {
    const s = setup(5);
    const before = bal(s, SIKKE);
    ok(s, "island.unlockParcel", { px: 1, pz: 0 });
    expect(bal(s, SIKKE)).toBeLessThan(before);
    expect(s.getRoot().islands[0]!.parcels.length).toBe(5);
  });

  it("İlham: etkinlik İlham kazandırır, araştırma İlham harcar (Kütüphane)", () => {
    const s = setup(6);
    ok(s, "building.build", { id: "bld.knowledge.library_01", pos: [0, 0, 0], yaw: 0 });
    const uid = s.getRoot().buildings.find((b) => s.getRoot().idTable[b.defIx] === "bld.knowledge.library_01")!.objectUid;
    // interaction point ID: the first valid point is tried
    let earned = false;
    for (const point of ["p0", "p1", "p2", "p3"]) {
      const before = bal(s, ILHAM);
      if (s.dispatch({ type: "life.doActivity", payload: { uid, point } } as never).ok && bal(s, ILHAM) > before) {
        earned = true;
        break;
      }
    }
    expect(earned).toBe(true);
    const before = bal(s, ILHAM);
    sys(s, "economy.grant", { id: ILHAM, n: 60, reason: "test" });
    ok(s, "research.unlock", { id: "research.yapi.kavisli_01" });
    expect(bal(s, ILHAM)).toBeLessThan(before + 60);
  });

  it("günlük öneri alınır (görev ödülü Sikke + İlham verir)", () => {
    const s = setup(6);
    ok(s, "quest.refreshDaily", {});
    const offers = (s.getRoot().quests as { daily?: { offers: string[] } }).daily?.offers ?? [];
    expect(offers.length).toBeGreaterThan(0);
    ok(s, "quest.takeDaily", { quest: offers[0] });
    expect(s.getRoot().quests.active.some((e) => e.id === offers[0])).toBe(true);
  });
});
