import { describe, expect, it } from "vitest";
import { filterFamilies, filterItems, filtersActive, groupVariants, NO_FILTERS, NO_FLAGS, type CatalogFlags } from "./selectors";
import type { CatalogItem } from "./types";

const item = (ref: string, extra: Partial<CatalogItem> = {}): CatalogItem => ({ ref, nameKey: ref, category: "decor", tint: "#fff", cost: [], ...extra });
const A = item("a", { tone: 1, size: "small" });
const B = item("b", { tone: 4, size: "large" });
const C = item("c", { tone: 1, size: "large" });
const flags: CatalogFlags = { ...NO_FLAGS, favorites: new Set(["b"]), owned: new Set(["c"]), fresh: new Set(["a", "c"]) };

describe("katalog süzgeçleri", () => {
  it("süzgeç yokken hepsi kalır", () => {
    expect(filtersActive(NO_FILTERS)).toBe(false);
    expect(filterItems([A, B, C], NO_FILTERS, flags)).toEqual([A, B, C]);
  });

  it("renk, boyut, yeni, favori, sahip olunan birlikte daraltır", () => {
    expect(filterItems([A, B, C], { ...NO_FILTERS, color: 1 }, flags)).toEqual([A, C]);
    expect(filterItems([A, B, C], { ...NO_FILTERS, color: 1, size: "large" }, flags)).toEqual([C]);
    expect(filterItems([A, B, C], { ...NO_FILTERS, onlyNew: true }, flags)).toEqual([A, C]);
    expect(filterItems([A, B, C], { ...NO_FILTERS, onlyFav: true }, flags)).toEqual([B]);
    expect(filterItems([A, B, C], { ...NO_FILTERS, onlyOwned: true, onlyNew: true }, flags)).toEqual([C]);
    expect(filtersActive({ ...NO_FILTERS, size: "small" })).toBe(true);
  });
});

describe("aile karoları (variantOf)", () => {
  const root = item("chair_01", { tone: 10, size: "small" });
  const red = item("chair_02", { tone: 0, size: "small", variantOf: "chair_01" });
  const tall = item("chair_03", { tone: 10, size: "large", variantOf: "chair_01" });
  const other = item("lamp_01", { tone: 2 });
  const orphan = item("rug_02", { tone: 5, variantOf: "rug_01" });

  it("seçenekler köklerinin altında toplanır; ana ızgarada yalnız kökler kalır, sıra korunur", () => {
    const fams = groupVariants([root, other, red, tall, orphan]);
    expect(fams.map((f) => f.head.ref)).toEqual(["chair_01", "lamp_01", "rug_02"]);
    expect(fams[0]!.options.map((o) => o.ref)).toEqual(["chair_01", "chair_02", "chair_03"]);
    expect(fams[1]!.options).toEqual([other]);
    expect(fams[2]!.options).toEqual([orphan]);
  });

  it("süzgeç aile bazında: seçeneklerden biri geçerse aile görünür, kök geçmezse ilk geçen seçenek karo olur", () => {
    const fams = groupVariants([root, red, tall, other]);
    const red0 = filterFamilies(fams, { ...NO_FILTERS, color: 0 }, NO_FLAGS);
    expect(red0.map((f) => [f.head.ref, f.options.map((o) => o.ref)])).toEqual([["chair_02", ["chair_02"]]]);
    const large = filterFamilies(fams, { ...NO_FILTERS, size: "large" }, NO_FLAGS);
    expect(large.map((f) => f.head.ref)).toEqual(["chair_03"]);
    expect(filterFamilies(fams, NO_FILTERS, NO_FLAGS)).toHaveLength(2);
    const clay = filterFamilies(fams, { ...NO_FILTERS, color: 10 }, NO_FLAGS);
    expect(clay[0]!.head.ref).toBe("chair_01");
    expect(clay[0]!.options.map((o) => o.ref)).toEqual(["chair_01", "chair_03"]);
  });
});
