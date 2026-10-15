import { describe, expect, it } from "vitest";
import { filterItems, filtersActive, NO_FILTERS, NO_FLAGS, type CatalogFlags } from "./selectors";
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
