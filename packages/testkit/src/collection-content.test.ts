import { loadSources, validateDefs, type SourceDef } from "@minik/content/compiler";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** Validator rules for the Island Notebook (docs/26 §5, §6.1): a single change on the real definitions. */

const defsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "content", "defs");
const base = loadSources(defsDir);

function rulesWith(edit: (by: Map<string, Record<string, unknown>>) => SourceDef[] | void): string[] {
  const by = new Map<string, Record<string, unknown>>(base.map((s) => [s.file.replace(/^.*\//, "").replace(/\.json$/, ""), structuredClone(s.data) as Record<string, unknown>]));
  const extra = edit(by) ?? [];
  const sources: SourceDef[] = [...base.map((s) => ({ file: s.file, data: by.get(s.file.replace(/^.*\//, "").replace(/\.json$/, "")) })), ...extra];
  return validateDefs(sources).issues.map((i) => i.rule);
}

const page = (id: string, kind: string, refs: string[], extra: Record<string, unknown> = {}): SourceDef => ({
  file: `col/${id}.json`,
  data: { id, ver: 1, since: "1.0.0", pack: "core", tags: ["collection"], nameKey: `${id}.name`, origin: "base", kind, entries: refs.map((ref) => ({ ref })), rewards: [], frozen: false, ...extra },
});

describe("koleksiyon doğrulayıcı kuralları", () => {
  it("depodaki tanımlar temiz", () => {
    expect(rulesWith(() => {})).toEqual([]);
  });

  it("çözülmeyen girdi ve türe uymayan önek", () => {
    expect(rulesWith(() => [page("col.decor.ghost_01", "decor", ["deco.ghost.none_01"])])).toEqual(expect.arrayContaining(["V-R01"]));
    expect(rulesWith(() => [page("col.decor.wrong_01", "decor", ["res.raw.wood_01"])])).toContain("V-K01");
  });

  it("girdi iki sayfada / sayfada iki kez / boş sayfa", () => {
    expect(rulesWith(() => [page("col.decor.dupe_01", "decor", ["deco.seat.bench_01"])])).toContain("V-K03");
    expect(rulesWith(() => [page("col.pack.twice_01", "pack", ["deco.seat.bench_01", "deco.seat.bench_01"])])).toContain("V-K02");
    expect(rulesWith(() => [page("col.decor.empty_01", "decor", [])])).toContain("V-K02");
  });

  it("ödül kuralları: taslak ödül taşıyamaz; dondurulmuş sayfa 60 CP + 2..5 İnci; kozmetik henüz teslim edilemez", () => {
    const cp = { kind: "cp", n: 60 };
    const pearl = (n: number) => ({ kind: "currency", id: "cur.premium.inci_01", n });
    expect(rulesWith((by) => void Object.assign(by.get("col.recipe.handcraft_01")!, { frozen: false, rewards: [cp, pearl(3)] }))).toContain("V-K04");
    expect(rulesWith((by) => void (by.get("col.building.founding_01")!["rewards"] = [{ kind: "cp", n: 80 }, pearl(2)]))).toContain("V-K04");
    expect(rulesWith((by) => void (by.get("col.building.founding_01")!["rewards"] = [cp, pearl(9)]))).toContain("V-K04");
    expect(rulesWith((by) => void (by.get("col.building.founding_01")!["rewards"] = [cp, pearl(2), { kind: "item", id: "deco.seat.bench_01" }]))).toEqual(expect.arrayContaining(["V-K04", "V-K05"]));
    expect(rulesWith((by) => void (by.get("col.creation.portfolio_01")!["rewards"] = [cp]))).toContain("V-K07");
  });

  it("yerelleştirme anahtarı kalıbı", () => {
    expect(rulesWith((by) => void (by.get("col.decor.fences_01")!["nameKey"] = "item.col.decor.fences_01.name"))).toContain("V-K06");
    expect(rulesWith((by) => void (by.get("ach.decor.placer_01")!["nameKey"] = "ach.placer"))).toContain("V-K06");
  });

  it("başarım: artan eşik, 1/3/5 İnci, sayaç kaynağı, eşik tavanı", () => {
    const ach = (patch: Record<string, unknown>) => (by: Map<string, Record<string, unknown>>) => void Object.assign(by.get("ach.decor.placer_01")!, patch);
    expect(rulesWith(ach({ tiers: [{ at: 10, inci: 1 }, { at: 10, inci: 3 }, { at: 20, inci: 5 }] }))).toContain("V-A01");
    expect(rulesWith(ach({ tiers: [{ at: 10, inci: 2 }, { at: 30, inci: 3 }, { at: 60, inci: 5 }] }))).toContain("V-A01");
    expect(rulesWith(ach({ counter: { type: "share_card", distinct: true } }))).toContain("V-A02");
    expect(rulesWith(ach({ tiers: [{ at: 10, inci: 1 }, { at: 30, inci: 3 }, { at: 10000, inci: 5 }] }))).toContain("V-S04");
  });
});
