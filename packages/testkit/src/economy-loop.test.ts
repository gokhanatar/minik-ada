import { writeFileSync } from "node:fs";
import type { ContentDb } from "@minik/content";
import { AS_THRESHOLDS, economyBalance, gatherNodes, npcOfferDue, npcOpenRequests, npcUnlockable, type Store } from "@minik/core";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "./content-fixture";

/**
 * Ekonomi döngüsü, baştan sona (docs/24, docs/61): yeni profil, yalnızca oyuncu komutları, gerçek içerik.
 * Hiçbir yerde `economy.grant`, `debug` kaynağı ya da kopya ödül yoktur; para ve malzeme yalnızca
 * oyunun kendi kazanç yollarından gelir. "Para kazanmanın yolu yok" çıkmazı bu testi kırar.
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
const RAW = [WOOD, STONE, FIBER, CLAY, "res.raw.metal_01", "res.raw.crystal_01"];

const HOUSE = "bld.home.house_01";
const GARDEN = "bld.nature.garden_01";
const WORKSHOP = "bld.home.workshop_01";
const STORAGE = "bld.home.storage_01";
const CAFE = "bld.community.cafe_01";

type Pos = [number, number, number];

/** Oyuncu: tek giriş noktası komutlardır; her komut sayılır (zaman yerine eylem sayısı, K15). */
class Player {
  readonly s: Store;
  commands = 0;
  readonly log: string[] = [];
  private slot = 0;
  constructor(readonly content: ContentDb) {
    this.s = newGameStore(content);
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
  /** Bir binanın sıradaki seviyesinin bedeli (kurma ya da yükseltme). */
  nextCost(id: string): Record<string, number> {
    const def = this.content.get<{ levels: { cost?: { currencies?: { id: string; n: number }[]; materials?: { id: string; n: number }[] } }[] }>(id)!;
    const lv = def.levels[this.level(id)];
    const out: Record<string, number> = {};
    for (const a of [...(lv?.cost?.currencies ?? []), ...(lv?.cost?.materials ?? [])]) out[a.id] = a.n;
    return out;
  }
  /** Teslime hazır görevlerin hepsi (oyuncu görev balonuna dokunur). */
  claimAll(): number {
    let n = 0;
    for (;;) {
      const e = this.s.getRoot().quests.active.find((x) => x.status === "claimable");
      if (!e) return n;
      this.must("quest.claim", { quest: e.id });
      n++;
    }
  }
  /** Boş ve çakışmasız sıradaki dekor yeri (ızgara). */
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
  /** Şarjı olan ilk kaynak noktası (istenen tür ya da herhangi) toplanır. */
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
  debugDecor(): string {
    const root = this.s.getRoot();
    const seen = new Set(root.islands[0]!.uniqueSeen.map((ix) => root.idTable[ix]));
    const out: string[] = [];
    for (const id of this.content.withPrefix("deco")) {
      const d = this.content.get<{ recipe?: string; pack?: string; linear?: unknown }>(id)!;
      if (seen.has(id) || id.startsWith("deco.event.") || !d.recipe) continue;
      const r = this.content.get<{ inputs: { id: string; n: number }[]; coin?: number }>(d.recipe)!;
      const miss = r.inputs.filter((i) => this.bal(i.id) < i.n).map((i) => i.id.split(".").pop() + i.n);
      out.push(`${id.replace("deco.", "")}[${r.inputs.map((i) => i.id.split(".").pop() + i.n).join("+")}+${r.coin ?? 0}]${miss.length ? " EKSIK " + miss.join(",") : ""}${d.linear ? " lineer" : ""}`);
    }
    return out.slice(0, 12).join("; ");
  }
  /** Katalogdaki en ucuz, henüz konmamış dekor (bedeli şu an karşılanabilen). */
  cheapestNewDecor(reserve: Record<string, number> = {}): string | undefined {
    const root = this.s.getRoot();
    const seen = new Set(root.islands[0]!.uniqueSeen.map((ix) => root.idTable[ix]));
    let best: { id: string; cost: number } | undefined;
    for (const id of this.content.withPrefix("deco")) {
      const d = this.content.get<{ id: string; recipe?: string; pack?: string; linear?: unknown; spatial?: { placementRule?: string } }>(id)!;
      if (d.spatial?.placementRule !== "ground") continue;
      if (seen.has(d.id) || id.startsWith("deco.event.") || !d.recipe || d.linear) continue;
      const r = this.content.get<{ inputs: { id: string; n: number }[]; coin?: number }>(d.recipe);
      if (!r) continue;
      if (r.inputs.some((i) => this.bal(i.id) - (reserve[i.id] ?? 0) < i.n) || this.bal(SIKKE) - (reserve[SIKKE] ?? 0) < (r.coin ?? 0)) continue;
      const cost = r.inputs.reduce((s, i) => s + i.n, 0) + (r.coin ?? 0);
      if (!best || cost < best.cost) best = { id: d.id, cost };
    }
    return best?.id;
  }
}

describe("ekonomi döngüsü: yeni profil, ilk 30 dakika", () => {
  it("Ev, Bahçe, Atölye, Kafe kurulur; dekor alınır; yükseltme yapılır; çıkmaz yok", () => {
    const p = new Player(content);
    // 1) Ev ve Bahçe bedelsizdir; ilk görev başlangıç hediyesini (Sikke + malzeme) getirir.
    expect(p.bal(SIKKE)).toBe(0);
    p.build(HOUSE, [0, 0, 0]);
    expect(p.bal(SIKKE)).toBeGreaterThan(0);
    expect(p.bal(WOOD)).toBeGreaterThan(0);
    p.build(GARDEN, [-80, 0, 0]);
    // 2) Öğretici zinciri: 3 dekor -> Ev L2 -> topla -> Atölye -> bank.
    for (const ref of ["deco.plant.round_tree_01", "deco.nature.rock_01", "deco.seat.bench_01"]) expect(p.place(ref)).toEqual({ ok: true });
    expect(p.upgrade(HOUSE)).toEqual({ ok: true });
    expect(p.level(HOUSE)).toBe(2);
    expect(p.as).toBeGreaterThanOrEqual(3);
    // 3) Atölye (AS 3).
    p.build(WORKSHOP, [80, 0, 0]);
    expect(p.has(WORKSHOP)).toBe(true);
    // 4) Hedefler: bot, sıradaki hedefin bedelini ayırır; karşılanabiliyorsa yapar, değilse kazanç eylemi dener.
    type Goal = { name: string; id: string; kind: "build" | "upgrade"; minAs: number; pos?: Pos; done: () => boolean };
    const goals: Goal[] = [
      { name: "Depo", id: STORAGE, kind: "build", minAs: 4, pos: [-80, 0, -80], done: () => p.has(STORAGE) },
      { name: "Bahçe L2", id: GARDEN, kind: "upgrade", minAs: 4, done: () => p.level(GARDEN) >= 2 },
      { name: "Kafe", id: CAFE, kind: "build", minAs: 5, pos: [80, 0, -80], done: () => p.has(CAFE) },
    ];
    const missing = (cost: Record<string, number>) => Object.entries(cost).filter(([id, n]) => p.bal(id) < n);
    let guard = 0;
    while (!goals.every((g) => g.done()) && guard++ < 400) {
      p.claimAll();
      const next = goals.find((g) => !g.done())!;
      const cost = p.nextCost(next.id);
      if (p.as >= next.minAs && missing(cost).length === 0) {
        if (next.kind === "build") p.build(next.id, next.pos!);
        else expect(p.upgrade(next.id)).toEqual({ ok: true });
        continue;
      }
      // öğretici bank görevi: tarif tezgâhta yapılır, hazır kopya yerleştirilir
      if (p.questActive("qst.tutorial.craft_bench_01") && p.bal(PLANK) >= 3 && p.do("craft.make", { recipe: "rcp.workshop.bench_01", qty: 1 }).ok) {
        p.place("deco.seat.bench_01");
        p.claimAll();
        continue;
      }
      // işlenmiş malzeme eksikse Atölye'de üret
      const lack = missing(cost).map(([id]) => id);
      if (lack.includes(PLANK) && p.bal(WOOD) >= 2 && p.do("craft.make", { recipe: "rcp.process.plank_01", qty: 1 }).ok) continue;
      // kazanç: şarjlı kaynak noktası, sonra bedeli ayrılmış malzemeye dokunmayan yeni dekor
      if (p.gather()) continue;
      const { [SIKKE]: _skip, ...matsOnly } = cost;
      const d = p.cheapestNewDecor(matsOnly);
      if (d && p.place(d).ok) continue;
      writeFileSync("D:/tmp/stuck.txt", `${p.debugDecor()}\n${p.log.join("\n")}`);
      throw new Error(`ÇIKMAZ (${next.name} bekleniyor, ${guard}. tur, eksik ${JSON.stringify(missing(cost))})\n${p.state()}`);
    }
    expect(goals.every((g) => g.done()), p.state()).toBe(true);
    expect(p.as).toBeGreaterThanOrEqual(5);
    expect(p.commands).toBeLessThanOrEqual(220);
    // dekor alındı (benzersiz tür sayısı), bina var
    expect(p.s.getRoot().islands[0]!.uniqueSeen.length).toBeGreaterThanOrEqual(8);
    void [ILHAM, RAW, AS_THRESHOLDS, npcOfferDue, npcOpenRequests, npcUnlockable];
  });
});
