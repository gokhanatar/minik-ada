import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { defineRecipe, type Recipe } from "@minik/geo";
import { auditAll, auditRecipe, formatReport, RULES, violatesError } from "./proportions";

const assetsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "assets", "src");
const load = async (re: RegExp): Promise<Recipe[]> => {
  const out: Recipe[] = [];
  for (const f of readdirSync(assetsDir).filter((n) => re.test(n)).sort()) out.push(((await import(pathToFileURL(join(assetsDir, f)).href)) as { default: Recipe }).default);
  return out;
};
const recipes = await load(/^(deco|part)\..+\.geo\.ts$/);

describe("oran denetleyicisi (docs/35 §3.5)", () => {
  it("dekor ve yapı parçası reçeteleri hata düzeyinde aralık içinde", () => {
    const findings = auditAll(recipes);
    const errors = findings.filter((f) => !f.ok && f.level === "error");
    expect(errors, formatReport(errors)).toEqual([]);
    // Keep the audit from passing vacuously: every decor item matches at least one rule.
    const covered = new Set(findings.map((f) => f.id));
    const uncovered = recipes.filter((r) => r.id.startsWith("deco.") && !covered.has(r.id)).map((r) => r.id);
    expect(uncovered).toEqual([]);
  }, 120_000);

  it("karakter oranları: kapı, oturma, masa, tezgah, çit, lamba, ağaç, çalı, çiçek kuralları tabloda", () => {
    const names = RULES.map((r) => r.name);
    for (const n of ["oturma yüksekliği", "masa yüksekliği", "tezgah yüksekliği", "çit yüksekliği", "sokak lambası", "küçük ağaç", "büyük ağaç", "çalı", "çiçek", "kapı yüksekliği", "kapı açıklığı", "kat yüksekliği", "duvar kalınlığı"]) {
      expect(names, n).toContain(n);
    }
  });

  it("denetleyici aralık dışını yakalar (oturma işareti 0.9 m olan sahte sandalye)", () => {
    const fake = defineRecipe({
      id: "deco.seat.fake_01",
      kitVer: 1,
      sizeClass: "small",
      params: {},
      build: (g) => g.markInteraction(g.paint(g.roundedBox([0.4, 1.0, 0.4], g.P1), g.color("clay", 2)), "seat", "sit", [0, 0.9, 0], 0),
    });
    const sit = auditRecipe(fake).find((f) => f.rule === "oturma yüksekliği");
    expect(sit?.ok).toBe(false);
    expect(sit?.level).toBe("error");
    expect(violatesError(fake, {})).toBe(true);
    const chair = recipes.find((r) => r.id === "deco.seat.chair_01")!;
    expect(violatesError(chair, {})).toBe(false);
  });
});
