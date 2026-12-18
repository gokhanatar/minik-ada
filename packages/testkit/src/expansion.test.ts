import { AS_THRESHOLDS, createRegistry, DEFAULT_LIMITS, economyBalance, expansion, Store, validatePlacement, type Command, type ContentLookup, type TxRecord } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { roundedPow, validateParcelRules, validateDefs, loadSources } from "@minik/content/compiler";
import type { SaveRoot } from "@minik/schema";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "./content-fixture";

/** Island expansion (docs/09) with real content and `rules/parcels.json`. */

let content: ContentDb;
let rules: expansion.ParcelRules;
beforeAll(() => {
  content = loadRepoContent();
  rules = expansion.parcelRules(content)!;
});

const SIKKE = "cur.soft.sikke_01";
const ALL_RES = ["res.raw.wood_01", "res.raw.stone_01", "res.raw.fiber_01", "res.raw.clay_01", "res.raw.metal_01", "res.raw.crystal_01", "res.proc.plank_01", "res.proc.brick_01", "res.proc.cloth_01", "res.proc.glass_01"];

const unlock = (s: Store, px: number, pz: number, extra: Record<string, unknown> = {}) => s.dispatch({ type: "island.unlockParcel", payload: { px, pz, ...extra } });

function setAs(s: Store, as: number): void {
  const isl = s.getRoot().islands[0]!;
  const need = AS_THRESHOLDS[as]! - isl.cp;
  if (need > 0) expect(s.dispatch({ type: "progression.grantCp", payload: { n: need, reason: "test" } }, "system").ok).toBe(true);
  expect(s.getRoot().islands[0]!.level).toBeGreaterThanOrEqual(as);
}

function fund(s: Store, sikke = 5_000_000, res = 5_000): void {
  expect(s.dispatch({ type: "economy.grant", payload: { id: SIKKE, n: sikke, reason: "test" } }, "system").ok).toBe(true);
  for (const id of ALL_RES) expect(s.dispatch({ type: "economy.grant", payload: { id, n: res, reason: "test" } }, "system").ok).toBe(true);
}

/** Sets up building state directly (the building system is not the subject of this test). */
function withBuildings(root: SaveRoot, list: [string, number][]): SaveRoot {
  let r = root;
  const rows: SaveRoot["buildings"] = [...r.buildings];
  for (const [id, level] of list) {
    let ix = r.idTable.indexOf(id);
    if (ix < 0) {
      r = { ...r, idTable: [...r.idTable, id] };
      ix = r.idTable.length - 1;
    }
    const at = rows.findIndex((b) => b.defIx === ix);
    const row = { objectUid: 90_000 + ix, defIx: ix, level };
    if (at >= 0) rows[at] = row;
    else rows.push(row);
  }
  return { ...r, buildings: rows };
}

const open = (root: SaveRoot) => root.islands[0]!.parcels.map((p) => `${p.px},${p.pz}`);

describe("maliyet tablosu", () => {
  it("P(n) = 200 * 1.35^n (n <= 18), sonrası P(18) * 1.15^(n-18); n = 2..14 Sikke geçersiz kılması (formula.overrides); yuvarlama: ham değer <1.000 -> 10, <10.000 -> 50, <100.000 -> 500, üstü 5.000 (yarım yukarı)", () => {
    expect(rules.rows).toHaveLength(32);
    const overrides = (rules as unknown as { formula: { overrides: Record<string, number> } }).formula.overrides;
    expect(Object.keys(overrides).map(Number)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    let total = 0;
    rules.rows.forEach((r, n) => {
      expect(r.total).toBe(n + 5);
      // Independent check: the floating-point formula, with the same rounding rule.
      const raw = n <= 18 ? 200 * 1.35 ** n : 200 * 1.35 ** 18 * 1.15 ** (n - 18);
      const step = raw < 1000 ? 10 : raw < 10_000 ? 50 : raw < 100_000 ? 500 : 5000;
      const formula = Math.round(raw / step) * step;
      expect(roundedPow(200, 27, 20, n, [{ below: 1000, step: 10 }, { below: 10_000, step: 50 }, { below: 100_000, step: 500 }, { step: 5000 }], { from: 18, num: 23, den: 20 })).toBe(formula);
      if (overrides[String(n)] !== undefined) {
        // The wood/stone cost was shifted to Coins: the override is higher than the formula.
        expect(r.sikke).toBe(overrides[String(n)]);
        expect(r.sikke).toBeGreaterThan(formula);
      } else expect(r.sikke).toBe(formula);
      if (n > 0) {
        expect(r.as).toBeGreaterThanOrEqual(rules.rows[n - 1]!.as);
        expect(r.sikke).toBeGreaterThanOrEqual(rules.rows[n - 1]!.sikke);
      }
      total += r.sikke;
    });
    expect(total).toBe(1_966_110); // docs/09 §3.4
    expect(rules.rows.filter((r) => r.milestone).map((r) => r.total)).toEqual([9, 14, 19, 24, 29, 34]);
  });

  it("derleyici sapmayı yakalar (Sikke, AS sırası, kilometre taşı malzemesi, çözülmeyen atıf)", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const { defs } = validateDefs(loadSources(join(here, "..", "..", "content", "defs")));
    expect(validateParcelRules(rules, "parcels.json", defs)).toEqual([]);
    const bad = structuredClone(rules) as unknown as { rows: { sikke: number; as: number; materials?: { id: string; n: number }[] }[] };
    bad.rows[3]!.sikke += 10;
    bad.rows[6]!.as = 1;
    bad.rows[4]!.materials = [{ id: "res.raw.wood_01", n: 1 }];
    bad.rows[0]!.materials = [{ id: "res.raw.unobtainium_01", n: 1 }];
    const issues = validateParcelRules(bad, "parcels.json", defs).map((i) => i.message);
    expect(issues.some((m) => m.includes("P(3)"))).toBe(true);
    expect(issues.some((m) => m.includes("azalamaz"))).toBe(true);
    expect(issues.some((m) => m.includes("proje adımlarında"))).toBe(true);
    expect(issues.some((m) => m.includes("unobtainium"))).toBe(true);
  });

  it("derleyici bozuk şekli çökmeden raporlar; tamsayı, başlangıç alanı ve halka kapasitesi denetlenir", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const { defs } = validateDefs(loadSources(join(here, "..", "..", "content", "defs")));
    type Raw = {
      rows: unknown;
      field: { min: number };
      start: [number, number][];
      milestones: { steps?: unknown }[];
      discovery: { cp: number; sikkeByAs?: unknown; kinds?: unknown; rings: Record<string, number> };
    };
    const check = (mut: (d: Raw) => void): string[] => {
      const d = structuredClone(rules) as unknown as Raw;
      mut(d);
      return validateParcelRules(d, "parcels.json", defs).map((i) => i.message);
    };
    for (const mut of [
      (d: Raw) => delete d.discovery.sikkeByAs,
      (d: Raw) => delete d.discovery.kinds,
      (d: Raw) => (d.rows = {}),
      (d: Raw) => delete d.milestones[0]!.steps,
    ]) {
      expect(() => check(mut)).not.toThrow();
      expect(check(mut).length).toBeGreaterThan(0);
    }
    expect(check((d) => ((d.rows as { as: number }[])[0]!.as = 4.5)).length).toBeGreaterThan(0);
    expect(check((d) => (d.discovery.cp = 1.5)).length).toBeGreaterThan(0);
    expect(check((d) => (d.field.min = -3.5)).length).toBeGreaterThan(0);
    expect(check((d) => (d.start[0] = [5, 5])).some((m) => m.includes("başlangıç"))).toBe(true);
    // Even if the ring total adds up, the inner ring edge has only 8 parcels: 9 markers do not fit.
    expect(check((d) => Object.assign(d.discovery.rings, { innerEdge: 9, innerCorner: 1, outer: 0 })).some((m) => m.includes("halka"))).toBe(true);
  });
});

describe("parsel açma", () => {
  it("AS kapısı + Sikke + malzeme; türetilmiş harcama; olay ve sıra", () => {
    const s = newGameStore(content);
    fund(s, 1000, 50);
    expect(unlock(s, 1, 0)).toMatchObject({ ok: false, code: "as_gate" });
    setAs(s, 4);
    const before = { sikke: economyBalance(s.getRoot(), SIKKE), wood: economyBalance(s.getRoot(), "res.raw.wood_01"), stone: economyBalance(s.getRoot(), "res.raw.stone_01"), fiber: economyBalance(s.getRoot(), "res.raw.fiber_01") };
    const r = unlock(s, 1, 0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.events.find((e) => e.type === "island.parcelUnlocked")?.data).toEqual({ island: 0, px: 1, pz: 0, order: 4 });
    expect(r.record.important).toBe(true);
    const root = s.getRoot();
    expect(root.islands[0]!.parcels.at(-1)).toMatchObject({ px: 1, pz: 0, order: 4 });
    expect(economyBalance(root, SIKKE)).toBe(before.sikke - 200);
    expect(economyBalance(root, "res.raw.wood_01")).toBe(before.wood); // no wood cost (parsel1b: wood is left for requests)
    expect(economyBalance(root, "res.raw.stone_01")).toBe(before.stone - 2);
    expect(economyBalance(root, "res.raw.fiber_01")).toBe(before.fiber - 2);
    // The price of the next unlock depends on order, not position: 270 + stone 3 + fiber 2 (AS 6).
    expect(expansion.nextRow(root, rules)).toMatchObject({ total: 6, as: 6, sikke: 270 });
  });

  it("yetersiz bedel atomik reddedilir; durum değişmez", () => {
    const s = newGameStore(content);
    setAs(s, 4);
    const before = s.getState();
    expect(unlock(s, 1, 0)).toMatchObject({ ok: false, code: "insufficient" });
    expect(s.getState()).toBe(before);
  });

  it("4-komşuluk: köşe komşusu ve uzak parsel açılmaz; açılmış parsel yeniden açılmaz; çift dokunuş reddedilir", () => {
    const s = newGameStore(content);
    fund(s);
    setAs(s, 25);
    expect(unlock(s, 1, 1)).toMatchObject({ ok: false, code: "not_frontier" });
    expect(unlock(s, 2, 2)).toMatchObject({ ok: false, code: "not_frontier" });
    expect(unlock(s, 0, 0)).toMatchObject({ ok: false, code: "already_open" });
    expect(unlock(s, 1, 0, { expected: 4 }).ok).toBe(true);
    expect(unlock(s, 1, 1, { expected: 4 })).toMatchObject({ ok: false, code: "count_mismatch" });
    expect(unlock(s, 1, 1, { expected: 5 }).ok).toBe(true);
    expect(expansion.frontier(s.getRoot(), rules)).toContainEqual([2, 1]);
  });

  it("alan sınırı (docs/08: -3..2) ve kayıt aralığı (-6..5)", () => {
    const s = newGameStore(content);
    fund(s);
    setAs(s, 25);
    for (const x of [1, 2]) expect(unlock(s, x, 0).ok).toBe(true);
    expect(unlock(s, 3, 0)).toMatchObject({ ok: false, code: "out_of_field" });
    expect(unlock(s, 6, 0)).toMatchObject({ ok: false, code: "bad_payload" });
    expect(expansion.frontier(s.getRoot(), rules).some(([x]) => x > 2)).toBe(false);
  });

  it("36 parsel tavanı: alan 2.0 boyutuna (-6..5) genişlese de 36'dan fazla açılmaz", () => {
    const wide = { ...rules, field: { min: -6, max: 5 } };
    const lookup: ContentLookup = { get: (id) => content.get(id), rule: <T,>(n: string) => (n === "parcels" ? (wide as T) : content.rule<T>(n)) };
    const base = newGameStore(content).getRoot();
    const parcels: SaveRoot["islands"][number]["parcels"] = [];
    for (let z = -3; z <= 2; z++) for (let x = -3; x <= 2; x++) parcels.push({ px: x, pz: z, order: parcels.length });
    const root: SaveRoot = { ...base, islands: [{ ...base.islands[0]!, parcels, level: 40, cp: AS_THRESHOLDS[40]! }] };
    const s = new Store(createRegistry(), root, { dev: true, content: lookup, limits: { ...DEFAULT_LIMITS, asCap: 40 } });
    fund(s, 100_000_000);
    expect(expansion.frontier(s.getRoot(), wide).length).toBeGreaterThan(0);
    expect(unlock(s, 3, 0)).toMatchObject({ ok: false, code: "parcel_cap" });
  });

  it("geri alınamaz: geri al yığınına girmez, geri al parseli kapatmaz", () => {
    const s = newGameStore(content);
    fund(s);
    setAs(s, 4);
    const undoBefore = s.getRoot().undo.length;
    expect(unlock(s, 1, 0).ok).toBe(true);
    expect(s.getRoot().undo.length).toBe(undoBefore);
    s.dispatch({ type: "history.undo", payload: { stack: "island" } });
    expect(open(s.getRoot())).toContain("1,0");
  });

  it("1.0: AS tavanı 25 iken 22. parselden sonra AS kapısı (26) durdurur; açık parseller hep tek bileşen", () => {
    const s = newGameStore(content);
    s.reset(withBuildings(s.getRoot(), [["bld.home.master_hut_01", 5], ["bld.home.workshop_01", 1]]));
    fund(s, 10_000_000, 20_000);
    setAs(s, 25);
    let k = 7;
    while (s.getRoot().islands[0]!.parcels.length < 22) {
      const root = s.getRoot();
      const row = expansion.nextRow(root, rules)!;
      if (row.milestone) completeMilestone(s, row.milestone);
      const fr = expansion.frontier(s.getRoot(), rules);
      k = (k * 1103515245 + 12345) % 2147483648;
      const [px, pz] = fr[k % fr.length]!;
      const r = unlock(s, px, pz);
      expect(r.ok, r.ok ? "" : r.code).toBe(true);
      expect(connected(s.getRoot())).toBe(true);
    }
    const fr = expansion.frontier(s.getRoot(), rules);
    expect(unlock(s, fr[0]![0], fr[0]![1])).toMatchObject({ ok: false, code: "as_gate" });
    expect(s.getRoot().islands[0]!.parcels.map((p) => p.order)).toEqual([...Array(22).keys()]);
  });
});

function connected(root: SaveRoot): boolean {
  const set = new Set(open(root));
  const seen = new Set<string>(["0,0"]);
  const stack = ["0,0"];
  while (stack.length) {
    const [x, z] = stack.pop()!.split(",").map(Number) as [number, number];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const k = `${x + dx},${z + dz}`;
      if (set.has(k) && !seen.has(k)) {
        seen.add(k);
        stack.push(k);
      }
    }
  }
  return seen.size === set.size;
}

function completeMilestone(s: Store, key: string): void {
  const m = rules.milestones.find((x) => x.key === key)!;
  for (const mat of m.steps[0]!.materials!) expect(s.dispatch({ type: "expansion.deliver", payload: { key, id: mat.id, n: mat.n } }).ok).toBe(true);
  expect(s.dispatch({ type: "expansion.advance", payload: { key, step: 1 } }).ok).toBe(true);
  expect(s.dispatch({ type: "expansion.advance", payload: { key, step: 2 } }).ok).toBe(true);
}

/** A save with 8 parcels unlocked (KT1 visible). */
function atEight(): Store {
  const s = newGameStore(content);
  fund(s);
  setAs(s, 11);
  for (const [x, z] of [[1, 0], [1, -1], [-2, 0], [-2, -1]] as const) expect(unlock(s, x, z).ok).toBe(true);
  return s;
}

describe("kilometre taşı projesi (KT1)", () => {
  it("proje tamamlanmadan 9. parsel açılmaz; Usta Kulübesi şartı; kısmi teslim; bileşen Atölye ister; hazır olunca yalnızca Sikke", () => {
    const s = atEight();
    expect(expansion.milestoneStatus(s.getRoot(), rules, "kt1")).toBe("VISIBLE");
    expect(expansion.milestoneStatus(s.getRoot(), rules, "kt2")).toBe("LOCKED");
    expect(unlock(s, 0, 1)).toMatchObject({ ok: false, code: "milestone_pending" });
    const deliver = (id: string, n: number) => s.dispatch({ type: "expansion.deliver", payload: { key: "kt1", id, n } });
    expect(deliver("res.raw.wood_01", 5)).toMatchObject({ ok: false, code: "locked" });

    s.reset(withBuildings(s.getRoot(), [["bld.home.master_hut_01", 1]]));
    const wood = economyBalance(s.getRoot(), "res.raw.wood_01");
    expect(deliver("res.raw.wood_01", 3).ok).toBe(true);
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(wood - 3);
    expect(expansion.milestoneStatus(s.getRoot(), rules, "kt1")).toBe("ACTIVE");
    expect(deliver("res.raw.wood_01", 4)).toMatchObject({ ok: false, code: "over_delivery" });
    expect(deliver("res.raw.metal_01", 1)).toMatchObject({ ok: false, code: "not_needed" });
    expect(s.dispatch({ type: "expansion.advance", payload: { key: "kt1", step: 0 } })).toMatchObject({ ok: false, code: "wrong_step" });
    expect(deliver("res.raw.wood_01", 3).ok).toBe(true);
    expect(deliver("res.raw.stone_01", 14).ok).toBe(true);
    expect(deliver("res.raw.fiber_01", 10).ok).toBe(true);
    const last = deliver("res.proc.plank_01", 2);
    expect(last.ok && last.events.some((e) => e.type === "expansion.stepDone")).toBe(true);
    expect(expansion.milestoneOf(s.getRoot(), "kt1")).toMatchObject({ step: 1 });

    expect(s.dispatch({ type: "expansion.advance", payload: { key: "kt1", step: 1 } })).toMatchObject({ ok: false, code: "station_missing" });
    s.reset(withBuildings(s.getRoot(), [["bld.home.workshop_01", 1]]));
    const plank = economyBalance(s.getRoot(), "res.proc.plank_01");
    expect(s.dispatch({ type: "expansion.advance", payload: { key: "kt1", step: 1 } }).ok).toBe(true);
    expect(economyBalance(s.getRoot(), "res.proc.plank_01")).toBe(plank - 2);
    expect(s.dispatch({ type: "expansion.advance", payload: { key: "kt1", step: 1 } })).toMatchObject({ ok: false, code: "step_mismatch" });
    const ready = s.dispatch({ type: "expansion.advance", payload: { key: "kt1", step: 2 } });
    expect(ready.ok && ready.events.some((e) => e.type === "expansion.milestoneReady")).toBe(true);
    expect(expansion.milestoneStatus(s.getRoot(), rules, "kt1")).toBe("READY");

    const sikke = economyBalance(s.getRoot(), SIKKE);
    const woodNow = economyBalance(s.getRoot(), "res.raw.wood_01");
    const r = unlock(s, 0, 1);
    expect(r.ok && r.events.some((e) => e.type === "expansion.milestoneDone")).toBe(true);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(sikke - 1650);
    expect(economyBalance(s.getRoot(), "res.raw.wood_01")).toBe(woodNow);
    expect(expansion.milestoneStatus(s.getRoot(), rules, "kt1")).toBe("DONE");
  });
});

describe("keşif işaretleri", () => {
  it("dağılım: 10 işaret (4/3/3), halkalar 2/1/7, aynı tür kenar komşusu değil, iç halka türleri farklı", () => {
    const inner = new Set(["-2,-1", "-2,0", "1,-1", "1,0", "-1,-2", "0,-2", "-1,1", "0,1"]);
    const corner = new Set(["-2,-2", "1,-2", "-2,1", "1,1"]);
    for (let seed = 0; seed < 1500; seed++) {
      const marks = expansion.discoveryMarks(seed * 2654435761 >>> 0, rules);
      expect(marks.size).toBe(10);
      const kinds = [0, 0, 0];
      let ie = 0;
      let ic = 0;
      const innerKinds: number[] = [];
      for (const [k, v] of marks) {
        kinds[v]!++;
        if (inner.has(k)) {
          ie++;
          innerKinds.push(v);
        } else if (corner.has(k)) ic++;
        const [x, z] = k.split(",").map(Number) as [number, number];
        for (const [dx, dz] of [[1, 0], [0, 1]] as const) expect(marks.get(`${x + dx},${z + dz}`)).not.toBe(v);
      }
      expect(kinds).toEqual([4, 3, 3]);
      expect([ie, ic, 10 - ie - ic]).toEqual([2, 1, 7]);
      expect(new Set(innerKinds).size).toBe(2);
    }
  });

  it("açılınca görünür; keşif eylemi türün sırasına göre ödül + Sikke(AS) + 30 CP verir, bir kez", () => {
    const s = newGameStore(content);
    fund(s, 10_000, 100);
    setAs(s, 6);
    const marks = expansion.discoveryMarks(expansion.islandSeed(s.getRoot()), rules);
    const frontierMark = expansion.frontier(s.getRoot(), rules).find(([x, z]) => marks.has(`${x},${z}`))!;
    expect(frontierMark).toBeDefined();
    const [px, pz] = frontierMark;
    const kindIx = marks.get(`${px},${pz}`)!;
    const kind = rules.discovery.kinds[kindIx]!;
    const r = unlock(s, px, pz);
    expect(r.ok && r.events.find((e) => e.type === "island.discoveryRevealed")?.data).toEqual({ island: 0, px, pz, kind: kind.key });
    expect(s.getRoot().islands[0]!.parcels.at(-1)!.discovery).toEqual({ defIx: kindIx, found: false });

    const isl = s.getRoot().islands[0]!;
    const sikke = economyBalance(s.getRoot(), SIKKE);
    const reward = kind.rewards[0]![0]!;
    const resBefore = economyBalance(s.getRoot(), reward.id);
    const c = s.dispatch({ type: "island.claimDiscovery", payload: { px, pz } });
    expect(c.ok && c.events.find((e) => e.type === "island.discoveryFound")?.data).toEqual({ island: 0, px, pz, kind: kind.key, order: 1 });
    const after = s.getRoot();
    expect(economyBalance(after, SIKKE)).toBe(sikke + rules.discovery.sikkeByAs.table[isl.level - 1]!);
    expect(economyBalance(after, reward.id)).toBe(resBefore + reward.n);
    expect(after.islands[0]!.cp).toBe(isl.cp + 30);
    expect(s.dispatch({ type: "island.claimDiscovery", payload: { px, pz } })).toMatchObject({ ok: false, code: "already_found" });
    expect(s.dispatch({ type: "island.claimDiscovery", payload: { px: 0, pz: 0 } })).toMatchObject({ ok: false, code: "no_discovery" });
    expect(s.dispatch({ type: "island.claimDiscovery", payload: { px: 2, pz: 2 } })).toMatchObject({ ok: false, code: "not_open" });
  });
});

describe("yerleştirme yeni parselde", () => {
  it("açılmadan OUTSIDE_ISLAND, açıldıktan sonra geçerli ve yerleştirilebilir", () => {
    const s = newGameStore(content);
    fund(s);
    setAs(s, 4);
    const cand = { ref: "deco.prop.crate_01", transform: { pos: [8 * 16 + 40, 0, 40] as [number, number, number], yaw: 0, scale: [4, 4, 4] as [number, number, number] } };
    expect(validatePlacement(s.getRoot(), content, cand).status).toBe("OUTSIDE_ISLAND");
    expect(unlock(s, 1, 0).ok).toBe(true);
    expect(validatePlacement(s.getRoot(), content, cand).status).toBe("VALID");
    expect(s.dispatch({ type: "island.placeObject", payload: { ref: cand.ref, pos: cand.transform.pos, yaw: 0 } }).ok).toBe(true);
    // A neighboring parcel that is still locked is rejected.
    expect(validatePlacement(s.getRoot(), content, { ...cand, transform: { ...cand.transform, pos: [16 * 16 + 40, 0, 40] } }).status).toBe("OUTSIDE_ISLAND");
  });
});

describe("yeniden oynatma", () => {
  it("günlükteki kök komutlar aynı durumu üretir (açma, keşif, proje adımları)", () => {
    const start = withBuildings(newGameStore(content).getRoot(), [["bld.home.master_hut_01", 1], ["bld.home.workshop_01", 1]]);
    const s = new Store(createRegistry(), start, { dev: true, content });
    const records: TxRecord[] = [];
    s.onCommit((r) => records.push(r));
    fund(s);
    setAs(s, 11);
    const marks = expansion.discoveryMarks(expansion.islandSeed(start), rules);
    const script: Command[] = [];
    for (const [x, z] of [[1, 0], [1, -1], [-2, 0], [-2, -1]] as const) script.push({ type: "island.unlockParcel", payload: { px: x, pz: z } });
    for (const c of script) expect(s.dispatch(c).ok).toBe(true);
    for (const [k] of marks) {
      const [x, z] = k.split(",").map(Number) as [number, number];
      if (open(s.getRoot()).includes(k)) s.dispatch({ type: "island.claimDiscovery", payload: { px: x, pz: z } });
    }
    completeMilestone(s, "kt1");
    expect(unlock(s, 0, 1).ok).toBe(true);

    const r = new Store(createRegistry(), start, { dev: true, content });
    for (const rec of records) expect(r.replay(rec).ok).toBe(true);
    expect(r.getRoot()).toEqual(s.getRoot());
  });
});
