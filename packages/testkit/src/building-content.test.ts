import { loadSources, validateDefs, type SourceDef } from "@minik/content/compiler";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** Content validator rules for buildings, research and resource nodes (docs/11 §3.1, docs/24, docs/65 §4). */

const defsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "content", "defs");
const sources = () => loadSources(defsDir);

/** Changes a single definition and validates it; returns the rule codes. */
function rulesAfter(id: string, mutate: (d: Record<string, unknown>) => void): string[] {
  const list: SourceDef[] = sources().map((s) => {
    const d = structuredClone(s.data) as Record<string, unknown>;
    if (d["id"] === id) mutate(d);
    return { file: s.file, data: d };
  });
  return validateDefs(list).issues.map((i) => i.rule);
}

type Lv = { requires?: unknown; cost: { materials?: { id: string; n: number }[] }; spatial: { footprint: { w: number } }; needsSpec?: boolean };
const levels = (d: Record<string, unknown>) => d["levels"] as Lv[];

describe("bina/araştırma doğrulayıcısı", () => {
  it("depodaki içerik temiz", () => {
    expect(validateDefs(sources()).issues).toEqual([]);
  });

  it("bina kurmak araştırma istemez; L3 kapısı kademe II düğümlerinin tamamını ister", () => {
    expect(rulesAfter("bld.home.house_01", (d) => (levels(d)[0]!.requires = { type: "research", id: "research.yapi.kavisli_01" }))).toContain("V-B06");
    expect(rulesAfter("bld.home.house_01", (d) => (levels(d)[2]!.requires = { type: "as_gte", value: 9 }))).toContain("V-B06");
  });

  it("arsa seviyeyle değişmez; AS kapısı azalmaz; %60 depo kuralı; L4 iki uzmanlık", () => {
    expect(rulesAfter("bld.home.house_01", (d) => (levels(d)[1]!.spatial.footprint.w = 5))).toContain("V-B04");
    expect(rulesAfter("bld.home.house_01", (d) => (levels(d)[3]!.requires = { type: "as_gte", value: 2 }))).toContain("V-B03");
    expect(rulesAfter("bld.home.house_01", (d) => (levels(d)[1]!.cost.materials = [{ id: "res.raw.wood_01", n: 25 }]))).toContain("V-B07");
    expect(rulesAfter("bld.home.house_01", (d) => (d["specializations"] = (d["specializations"] as unknown[]).slice(0, 1)))).toContain("V-B08");
  });

  it("araştırma: kademe bedeli, ön koşul aynı dal, omurga tamlığı, araç çakışması", () => {
    expect(rulesAfter("research.yapi.kavisli_01", (d) => (d["cost"] = { inspire: 25 }))).toContain("R02");
    expect(rulesAfter("research.yapi.mekanik_01", (d) => (d["requires"] = ["research.editor.canlandirma_01"]))).toContain("R04");
    expect(rulesAfter("research.yapi.mimari_01", (d) => (d["side"] = true))).toContain("R05");
    expect(rulesAfter("research.editor.modul_01", (d) => (d["unlocks"] = [{ kind: "tool", key: "mirror" }]))).toContain("R07");
    expect(rulesAfter("research.editor.modul_01", (d) => (d["unlocks"] = [{ kind: "action", key: "x" }]))).toContain("R06");
  });

  it("kaynak noktası: tür başına tek şarj bedeli, yalnızca ham malzeme", () => {
    expect(rulesAfter("deco.nature.rock_01", (d) => ((d["gather"] as { regen: number }).regen = 7))).toContain("V-G02");
    expect(rulesAfter("deco.nature.rock_01", (d) => ((d["gather"] as { res: string }).res = "res.proc.plank_01"))).toContain("V-G01");
  });
});
