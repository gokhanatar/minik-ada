import { describe, expect, it } from "vitest";
import { ICONS } from "./icons/index.ts";
import { lexicon } from "./quality/rules.ts";

const REQUIRED = [
  "confirm", "cancel", "undo", "redo", "rotate", "duplicate", "delete", "stash", "move", "upgrade", "scale", "mirror", "group",
  "color", "magnet", "photo", "island_home", "build", "me", "book", "world", "settings", "materials", "sikke", "ilham", "inci",
  "locked", "new", "missing", "fix_drop", "fix_support",
  "place_valid", "place_warning", "place_overlapping", "place_intersecting", "place_occupied", "place_reserved", "place_blocked",
  "place_outside_island", "place_floating", "place_unsupported",
];

describe("ikon sözlüğü", () => {
  it("bir kavram = bir ikon, bir ikon = bir kavram (Q7)", () => {
    expect(lexicon(ICONS)).toEqual([]);
    const concepts = ICONS.map((r) => r.concept);
    expect(new Set(concepts).size).toBe(concepts.length);
    const ids = ICONS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("istenen tüm kavramlar sözlükte", () => {
    const have = new Set(ICONS.map((r) => r.concept));
    for (const c of REQUIRED) expect(have.has(c), c).toBe(true);
  });

  it("ton ailesi istisnası kullanan her ikonun gerekçesi ve docs/35 kaynağı var", () => {
    for (const r of ICONS) {
      if ((r.maxFamilies ?? 2) > 2) expect(r.deviation, r.id).toBeTruthy();
      expect(r.source, r.id).toMatch(/§3\.(12|14)/);
    }
  });
});
