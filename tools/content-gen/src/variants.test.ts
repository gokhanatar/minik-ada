import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { checkMesh, resolveParams, runRecipe, TRI_BUDGET, type Recipe } from "@minik/geo";
import { auditRecipe } from "./proportions";
import { graphemes } from "./variants/plan";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const decoDir = join(root, "packages", "content", "defs", "deco");
type Def = { id: string; variantOf?: string; cpValue: number; nameKey: string; category: string; geo: { recipe: string; params?: Record<string, number> }; defaultColors: number[]; bakedColors?: number[] };
const defs = readdirSync(decoDir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(decoDir, f), "utf8")) as Def);
const variants = defs.filter((d) => d.variantOf);
const names = JSON.parse(readFileSync(join(root, "locales", "tr", "content", "variants.json"), "utf8")) as Record<string, string>;

describe("dekor varyantları", () => {
  it("toplam dekor >= 600; her ailede en az 6 seçenek; kök tek basamak; CP yalnız kökte", () => {
    expect(defs.length).toBeGreaterThanOrEqual(600);
    const byRoot = new Map<string, number>();
    const ids = new Set(defs.map((d) => d.id));
    for (const v of variants) {
      expect(ids.has(v.variantOf!), v.id).toBe(true);
      expect(defs.find((d) => d.id === v.variantOf)!.variantOf, v.id).toBeUndefined();
      expect(v.cpValue, v.id).toBe(0);
      byRoot.set(v.variantOf!, (byRoot.get(v.variantOf!) ?? 0) + 1);
    }
    expect(byRoot.size).toBeGreaterThan(150);
    for (const [r, n] of byRoot) expect(n, r).toBeGreaterThanOrEqual(6);
  });

  it("Türkçe adlar: en çok 20 grafem, aile içinde benzersiz", () => {
    const seen = new Map<string, Set<string>>();
    for (const v of variants) {
      const name = names[v.nameKey]!;
      expect(name, v.id).toBeTruthy();
      expect(graphemes(name), name).toBeLessThanOrEqual(20);
      const s = seen.get(v.variantOf!) ?? new Set();
      expect(s.has(name), `${v.variantOf}: ${name}`).toBe(false);
      s.add(name);
      seen.set(v.variantOf!, s);
    }
  });

  it("her seçenek: üçgen bütçesi, palet / mesh kuralları ve oran hataları yok, renk kanalı tutarlı", async () => {
    const cache = new Map<string, Recipe>();
    const bad: string[] = [];
    for (const v of variants) {
      let r = cache.get(v.geo.recipe);
      if (!r) {
        r = ((await import(pathToFileURL(join(root, "assets", "src", `${v.geo.recipe}.geo.ts`)).href)) as { default: Recipe }).default;
        cache.set(v.geo.recipe, r);
      }
      const params = resolveParams(r, v.geo.params ?? {});
      const run = runRecipe(r, params, 0);
      if (run.tris > TRI_BUDGET[r.sizeClass]) bad.push(`${v.id}: üçgen ${run.tris}`);
      for (const i of checkMesh(run.mesh)) if (i.level === "error") bad.push(`${v.id}: ${i.rule}`);
      for (const f of auditRecipe(r, params)) if (!f.ok && f.level === "error") bad.push(`${v.id}: oran ${f.rule} ${f.value.toFixed(2)}`);
      if (v.bakedColors && v.bakedColors.length !== v.defaultColors.length) bad.push(`${v.id}: bakedColors`);
    }
    expect(bad).toEqual([]);
  }, 600_000);
});
