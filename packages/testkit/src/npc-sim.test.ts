import type { ContentDb } from "@minik/content";
import { internId, npc, pathing, type Store } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const CAFE = "bld.community.cafe_01";
const LIB = "bld.knowledge.library_01";
const HUT = "bld.home.master_hut_01";
const NPCS = ["npc.resident.cook_01", "npc.resident.librarian_01", "npc.resident.builder_01", "npc.visitor.traveler_01"];

function withBuildings(root: SaveRoot, list: string[], as: number): SaveRoot {
  let r = root;
  for (const id of list) {
    const t = internId(r, id);
    r = { ...t.root, buildings: [...t.root.buildings, { objectUid: 1_000_000 + t.root.buildings.length, defIx: t.ix, level: 1 }] };
  }
  return { ...r, islands: r.islands.map((i, k) => (k === 0 ? { ...i, level: as } : i)) };
}

function town(): Store {
  const s = newGameStore(content);
  fundStore(s, 900);
  s.reset(withBuildings(s.getRoot(), [CAFE, LIB, HUT], 6));
  for (const id of NPCS) expect(s.dispatch({ type: "npc.unlock", payload: { npc: id } }).ok).toBe(true);
  for (let i = 0; i < 12; i++) s.dispatch({ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n: 1, reason: "test" } }, "system");
  expect(s.dispatch({ type: "npc.offerRequest", payload: { npc: "npc.visitor.traveler_01" } }).ok).toBe(true);
  return s;
}

const place = (s: Store, ref: string, x: number, z: number) => s.dispatch({ type: "island.placeObject", payload: { ref, pos: [x, 0, z], yaw: 0 } });
const cost = (nav: pathing.IslandNav, cx: number, cz: number) => nav.grid.cost[pathing.cellIx(nav.grid, cx, cz)]!;

describe("adadan yol bulma ızgarası", () => {
  it("açık parseller çim, dışı kapalı; katı dekor kapatır, küçük bitki pahalı ama yürünür", () => {
    const s = newGameStore(content);
    fundStore(s);
    const nav = pathing.buildIslandNav(s.getRoot(), content);
    expect(cost(nav, 0, 0)).toBe(pathing.COST.GRASS);
    expect(cost(nav, -8, -8)).toBe(pathing.COST.GRASS);
    expect(cost(nav, 8, 0)).toBe(0);
    expect(cost(nav, -9, 0)).toBe(0);
    expect(place(s, "deco.prop.crate_01", 8, 8).ok).toBe(true); // center of cell (0,0)
    expect(place(s, "deco.plant.flower_01", 40, 8).ok).toBe(true); // cell (2,0)
    const dirty = pathing.refreshIslandNav(nav, s.getRoot(), content);
    expect(dirty.length).toBeGreaterThan(0);
    expect(cost(nav, 0, 0)).toBe(0);
    expect(cost(nav, 2, 0)).toBe(pathing.COST.PLANT);
    // It opens again once removed.
    const crate = s.getRoot().islands[0]!.objects.find((o) => s.getRoot().idTable[o[1]] === "deco.prop.crate_01")![0];
    s.dispatch({ type: "island.removeObjects", payload: { uids: [crate] } });
    pathing.refreshIslandNav(nav, s.getRoot(), content);
    expect(cost(nav, 0, 0)).toBe(pathing.COST.GRASS);
  });

  it("kirli bölge: yalnızca etkilenen parselin sürümü artar; sıfırdan kur = artımlı (rastgele diziler)", () => {
    const decos = ["deco.prop.crate_01", "deco.plant.flower_01", "deco.seat.bench_01", "deco.nature.rock_01", "deco.plant.bush_01", "deco.fence.picket_01"];
    fc.assert(
      fc.property(
        fc.array(fc.record({ kind: fc.constantFrom("place", "place", "remove"), d: fc.nat(decos.length - 1), x: fc.integer({ min: -7, max: 6 }), z: fc.integer({ min: -7, max: 6 }) }), { minLength: 1, maxLength: 12 }),
        (ops) => {
          const s = newGameStore(content);
          fundStore(s, 300);
          const nav = pathing.buildIslandNav(s.getRoot(), content);
          for (const op of ops) {
            const before = Uint32Array.from(nav.grid.parcelVer);
            if (op.kind === "place") place(s, decos[op.d]!, op.x * 16 + 8, op.z * 16 + 8);
            else {
              const objs = s.getRoot().islands[0]!.objects;
              if (objs.length) s.dispatch({ type: "island.removeObjects", payload: { uids: [objs[op.d % objs.length]![0]] } });
            }
            const dirty = pathing.refreshIslandNav(nav, s.getRoot(), content);
            const touched = new Set(dirty.map((i) => Math.floor(Math.floor(i / nav.grid.w) / 8) * nav.grid.pw + Math.floor((i % nav.grid.w) / 8)));
            for (let p = 0; p < before.length; p++) if (!touched.has(p) && nav.grid.parcelVer[p] !== before[p]) return false;
            const fresh = pathing.buildIslandNav(s.getRoot(), content);
            if (!fresh.grid.cost.every((c, i) => nav.grid.cost[i] === c)) return false;
          }
          return true;
        },
      ),
      { numRuns: 25 },
    );
  });

  it("sandık duvarındaki açıklıktan geçer; açıklık kapanınca ulaşılamaz", () => {
    const s = newGameStore(content);
    fundStore(s, 900);
    for (let cz = -8; cz <= 7; cz++) if (cz !== 3) expect(place(s, "deco.prop.crate_01", 8, cz * 16 + 8).ok).toBe(true);
    const nav = pathing.buildIslandNav(s.getRoot(), content);
    const p = pathing.findPath(nav.grid, [-5, -5], [5, -5])!;
    expect(p).not.toBeNull();
    expect(p.cells.some(([x, z]) => x === 0 && z === 3)).toBe(true);
    expect(place(s, "deco.prop.crate_01", 8, 3 * 16 + 8).ok).toBe(true);
    pathing.refreshIslandNav(nav, s.getRoot(), content);
    expect(pathing.findPath(nav.grid, [-5, -5], [5, -5])).toBeNull();
    expect(pathing.reachable(nav.grid, [-5, -5], [5, -5])).toBe(false);
  });
});

describe("NPC simülasyonu", () => {
  const clockAt = (slot: number, intoMs: number, dayCount = 1) => ({ dayCount, cycleMs: slot * npc.SLOT_MS + intoMs });

  it("program saatinden konum: her NPC adada yürünebilir hücrede; aynı girdi aynı konum (kalıcı duruma yazmaz)", () => {
    const s = town();
    const root = s.getRoot();
    const a = npc.npcSimulate(root, npc.createNpcSim(content), 0, { clock: clockAt(2, 1000) });
    const b = npc.npcSimulate(root, npc.createNpcSim(content), 0, { clock: clockAt(2, 1000) });
    expect(a).toEqual(b);
    expect(a.map((x) => x.defId).sort()).toEqual([...NPCS].sort());
    const nav = pathing.buildIslandNav(root, content);
    for (const actor of a) {
      expect(cost(nav, actor.cell[0], actor.cell[1])).toBeGreaterThan(0);
      expect(Math.abs(actor.x - (actor.cell[0] * 16 + 8))).toBeLessThanOrEqual(12);
    }
    expect(s.getRoot()).toBe(root);
    expect(a.find((x) => x.defId === "npc.visitor.traveler_01")!.hasRequest).toBe(true);
  });

  it("konum hesabı: dilim başında önceki hedefte (yolda), dilim sonunda hedefte", () => {
    const s = town();
    const root = s.getRoot();
    const sim = npc.createNpcSim(content);
    for (const key of NPCS.filter((k) => k.startsWith("npc.resident"))) {
      const end = npc.npcPoseAt(root, sim, key, clockAt(3, npc.SLOT_MS - 1))!;
      expect(["AtPoint", "Requesting", "Asleep"]).toContain(end.state);
      expect(end.cell).toEqual(end.target.cell);
      const prevEnd = npc.npcPoseAt(root, sim, key, clockAt(2, npc.SLOT_MS - 1))!;
      const start = npc.npcPoseAt(root, sim, key, clockAt(3, 0))!;
      expect(start.target.cell).toEqual(end.target.cell);
      if (start.state === "Traveling") expect(start.cell).toEqual(prevEnd.cell);
      else expect(start.cell).toEqual(end.cell);
      // Same (npc, day, slot) -> same target.
      expect(npc.npcPoseAt(root, npc.createNpcSim(content), key, clockAt(3, 5000))!.target).toEqual(start.target);
    }
  });

  it("görünür NPC zaman atlamasında ışınlanmaz, yürür; görünmeyen yeni saate göre hesaplanır", () => {
    const s = town();
    const root = s.getRoot();
    const sim = npc.createNpcSim(content);
    const first = npc.npcSimulate(root, sim, 0, { clock: clockAt(1, npc.SLOT_MS - 1) });
    const jumped = npc.npcSimulate(root, sim, 1, { clock: clockAt(4, 1000) });
    for (const a of jumped) {
      const was = first.find((f) => f.key === a.key)!;
      if (a.state === "Traveling") expect(Math.max(Math.abs(a.cell[0] - was.cell[0]), Math.abs(a.cell[1] - was.cell[1]))).toBeLessThanOrEqual(1);
    }
    let frame = jumped;
    for (let i = 0; i < 400 && frame.some((a) => a.state === "Traveling"); i++) frame = npc.npcSimulate(root, sim, 4, { clock: clockAt(4, 1000 + (i + 1) * 1000) });
    expect(frame.every((a) => a.state !== "Traveling")).toBe(true);
    // An unseen one (fresh sim) starts directly at its target at the same hour.
    const fresh = npc.npcSimulate(root, npc.createNpcSim(content), 0, { clock: clockAt(4, npc.SLOT_MS - 1) });
    expect(fresh.every((a) => a.state !== "Traveling")).toBe(true);
  });

  it("görüş alanı dışındaki NPC simüle edilmez; animasyonlu NPC sınırı aşılmaz", () => {
    const s = town();
    const root = s.getRoot();
    const sim = npc.createNpcSim(content);
    expect(npc.npcSimulate(root, sim, 1, { view: { x0: 100, z0: 100, x1: 120, z1: 120 } })).toEqual([]);
    expect(sim.actors.size).toBe(0);
    const capped = npc.npcSimulate(root, sim, 1, { animatedMax: 2 });
    expect(capped.filter((a) => a.animated).length).toBeLessThanOrEqual(2);
    // The one carrying a request has priority.
    const awake = capped.filter((a) => a.state !== "Asleep");
    if (awake.some((a) => a.hasRequest)) expect(capped.find((a) => a.hasRequest)!.animated).toBe(true);
  });

  it("önceliklendirme: 12 NPC'den en çok 8'i animasyonlu; istek taşıyan ve odağa yakın önce; uyuyan sayılmaz", () => {
    const actors: npc.NpcActor[] = Array.from({ length: 12 }, (_, i) => ({
      key: `n${String(i).padStart(2, "0")}`,
      defId: "npc.resident.cook_01",
      x: i * 16,
      z: 0,
      cell: [i, 0],
      state: i === 0 ? "Asleep" : "AtPoint",
      target: { want: "wander", cell: [i, 0], hidden: i === 0 },
      animated: false,
      hasRequest: i === 11,
      slot: 0,
    }));
    const out = npc.prioritizeAnimated(actors, [0, 0], npc.ANIMATED_MAX);
    const on = out.filter((a) => a.animated).map((a) => a.key);
    expect(on).toHaveLength(8);
    expect(on).toContain("n11");
    expect(on).not.toContain("n00");
    expect(on).toContain("n01");
    expect(on).not.toContain("n10");
  });

  it("yerleşim değişince NPC'ler kapanan hücrelerde durmaz", () => {
    const s = town();
    const sim = npc.createNpcSim(content);
    const before = npc.npcSimulate(s.getRoot(), sim, 0, { clock: clockAt(2, 2000) });
    // Block an NPC's target with a chest: on the next step, another target or a new path.
    const t = before.find((a) => a.state === "Traveling") ?? before[0]!;
    expect(place(s, "deco.prop.crate_01", t.target.cell[0] * 16 + 8, t.target.cell[1] * 16 + 8).ok).toBe(true);
    const nav = pathing.buildIslandNav(s.getRoot(), content);
    expect(cost(nav, t.target.cell[0], t.target.cell[1])).toBe(0);
    let frame = npc.npcSimulate(s.getRoot(), sim, 4, { clock: clockAt(2, 3000) });
    for (let i = 0; i < 400 && frame.some((a) => a.state === "Traveling"); i++) frame = npc.npcSimulate(s.getRoot(), sim, 4, { clock: clockAt(2, 4000 + i * 1000) });
    expect(frame.every((a) => a.state !== "Traveling")).toBe(true);
    for (const a of frame) if (a.state !== "Asleep") expect(cost(nav, a.cell[0], a.cell[1])).toBeGreaterThan(0);
  });
});
