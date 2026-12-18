import { describe, expect, it } from "vitest";
import { BUSES, busGain, dbToGain, DEFAULT_LEVELS, DEFAULT_VOLUME, duckDbFor, fromSaveVolume, gainToDb, levelToGain, sameVolume } from "./buses";

describe("veri yolu düzeyleri", () => {
  it("7 veri yolu ve docs/34 varsayılanları", () => {
    expect(BUSES).toHaveLength(7);
    expect(DEFAULT_LEVELS).toEqual({ music: 70, ambience: 60, ui: 80, build: 90, character: 80, environment: 75, event: 90 });
  });

  it("kaydırıcı eğrisi algısal: (değer/100)^2, sınırlarda kırpılır", () => {
    expect(levelToGain(0)).toBe(0);
    expect(levelToGain(100)).toBe(1);
    expect(levelToGain(50)).toBeCloseTo(0.25, 10);
    expect(levelToGain(70)).toBeCloseTo(0.49, 10);
    expect(levelToGain(-5)).toBe(0);
    expect(levelToGain(150)).toBe(1);
    expect(levelToGain(Number.NaN)).toBe(0);
  });

  it("son kazanç = ana * yol * kısma", () => {
    const v = { master: 50, levels: { ...DEFAULT_LEVELS, build: 100 }, mono: false };
    expect(busGain(v, "build")).toBeCloseTo(0.25, 10);
    expect(busGain(v, "build", -6)).toBeCloseTo(0.25 * dbToGain(-6), 10);
    // Ducking only ever lowers the gain.
    expect(busGain(v, "build", 6)).toBeCloseTo(0.25, 10);
    expect(busGain({ ...v, master: 0 }, "music")).toBe(0);
  });

  it("dB dönüşümleri", () => {
    expect(dbToGain(0)).toBe(1);
    expect(gainToDb(dbToGain(-9))).toBeCloseTo(-9, 10);
    expect(gainToDb(0)).toBe(Number.NEGATIVE_INFINITY);
  });

  it("kayıt ayarlarından eşleme: ambient -> ambience, env -> environment; ana ses yoksa 100", () => {
    const v = fromSaveVolume({ music: 10, ambient: 20, ui: 30, build: 40, character: 50, env: 60, event: 70 });
    expect(v.master).toBe(100);
    expect(v.mono).toBe(false);
    expect(v.levels).toEqual({ music: 10, ambience: 20, ui: 30, build: 40, character: 50, environment: 60, event: 70 });
    const w = fromSaveVolume({ music: 10, ambient: 20, ui: 30, build: 40, character: 50, env: 60, event: 70, master: 35, mono: true });
    expect(w.master).toBe(35);
    expect(w.mono).toBe(true);
    expect(fromSaveVolume({ music: 999, ambient: -3, ui: 30, build: 40, character: 50, env: 60, event: 70, master: "x" }).levels.music).toBe(100);
  });

  it("kısmalar toplanmaz; en derini geçerli", () => {
    expect(duckDbFor("music", [])).toBe(0);
    expect(duckDbFor("music", ["murmur"])).toBe(-4);
    expect(duckDbFor("music", ["murmur", "voiceGuide"])).toBe(-9);
    expect(duckDbFor("ambience", ["murmur", "celebration"])).toBe(0);
    expect(duckDbFor("ambience", ["voiceGuide"])).toBe(-9);
    expect(duckDbFor("build", ["voiceGuide", "editor"])).toBe(0);
  });

  it("ayar eşitliği", () => {
    expect(sameVolume(DEFAULT_VOLUME, { ...DEFAULT_VOLUME, levels: { ...DEFAULT_VOLUME.levels } })).toBe(true);
    expect(sameVolume(DEFAULT_VOLUME, { ...DEFAULT_VOLUME, levels: { ...DEFAULT_VOLUME.levels, ui: 1 } })).toBe(false);
  });
});
