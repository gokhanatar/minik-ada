import { describe, expect, it } from "vitest";
import { chooseLod, DEFAULT_LOD } from "./lod";

describe("chunk LOD seçimi", () => {
  it("mesafe eşikleri: yakın LOD0, orta LOD1, uzak LOD2", () => {
    expect(chooseLod(10, null, false, false)).toBe(0);
    expect(chooseLod(50, null, false, false)).toBe(1);
    expect(chooseLod(200, null, false, false)).toBe(2);
  });

  it("histerezis: sınırı %15 aşmadan katman değişmez (titreşim yok)", () => {
    const n = DEFAULT_LOD.nearM;
    expect(chooseLod(n * 1.1, 0, false, false)).toBe(0);
    expect(chooseLod(n * 1.2, 0, false, false)).toBe(1);
    expect(chooseLod(n * 0.9, 1, false, false)).toBe(1);
    expect(chooseLod(n * 0.8, 1, false, false)).toBe(0);
    const f = DEFAULT_LOD.farM;
    expect(chooseLod(f * 0.9, 2, false, false)).toBe(2);
    expect(chooseLod(f * 1.1, 1, false, false)).toBe(1);
    expect(chooseLod(f * 1.2, 1, false, false)).toBe(2);
  });

  it("genel bakış hep LOD2; seçili nesnenin chunk'ı hep LOD0", () => {
    expect(chooseLod(5, 0, true, false)).toBe(2);
    expect(chooseLod(500, 2, true, true)).toBe(0);
  });
});
