import { describe, expect, it } from "vitest";
import { isPentatonic } from "../theory";
import { MusicConductor, type MusicContext } from "./conductor";
import { padMidi, PAD_COUNT, PATTERN_STEPS, rhythmPattern } from "./rhythm";

const ctx0: MusicContext = { zone: "island", phase: "day", activity: "music", editor: false };

describe("ritim kalıpları", () => {
  it("12 kalıp belirleyici, 3-5 adım, art arda aynı ped yok, perdeler pentatonik", () => {
    for (let k = 0; k < 12; k++) {
      const p = rhythmPattern(k);
      expect(p).toEqual(rhythmPattern(k));
      expect(p).toHaveLength(PATTERN_STEPS(k));
      expect(p.length).toBeGreaterThanOrEqual(3);
      expect(p.length).toBeLessThanOrEqual(5);
      p.forEach((s, i) => {
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThan(PAD_COUNT);
        if (i > 0) expect(s).not.toBe(p[i - 1]);
      });
    }
    for (let i = 0; i < PAD_COUNT; i++) expect(isPentatonic(padMidi(i))).toBe(true);
  });
});

describe("ada müziği tercihi", () => {
  it("seçilen temel kalıp her kalıpta aynı; kapalı katmanlar istenmez; bölge tınısı sabit", () => {
    const c = new MusicConductor(7, ctx0);
    c.setPrefs({ base: 3, zone: "shore", phase: false, event: false });
    for (let t = 0; t < 4; t++) {
      const ph = c.startPhrase(t * 100);
      if (ph.kind === "music") expect(ph.base.ix).toBe(3);
    }
    const layers = c.layersAt(500);
    expect(layers.map((l) => l.slot)).toEqual(["zone"]);
    expect(layers[0]!.key).toBe("shore");
  });

  it("tercih yokken doğal seçim: etkinlik ve evre katmanı gelir", () => {
    const c = new MusicConductor(7, ctx0);
    c.startPhrase(0);
    const slots = c.layersAt(100).map((l) => l.slot);
    expect(slots).toContain("event");
    expect(slots.length).toBeLessThanOrEqual(2);
  });
});
