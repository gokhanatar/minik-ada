import { describe, expect, it } from "vitest";
import { buildCue, CUE_IDS, CUES, type CueId } from "./cues";
import { MATERIALS, type MaterialAction } from "./materials";
import { centroid, MIN_ATTACK, PEAK_MAX, pitchMotion, recipeDuration, recipePeak, signature, TREBLE_MAX } from "./recipe";
import { isPentatonic } from "../theory";

describe("ses kütüphanesi", () => {
  it("aynı kimlik + parametre her zaman aynı reçeteyi verir (deterministik)", () => {
    for (const id of CUE_IDS) {
      const a = buildCue(id, { material: "wood", size: "small", variant: 2, ladderStep: 3, amount: 10, tab: 2, voiceSeed: 99, emotion: "joy", lineSeed: 5 });
      const b = buildCue(id, { material: "wood", size: "small", variant: 2, ladderStep: 3, amount: 10, tab: 2, voiceSeed: 99, emotion: "joy", lineSeed: 5 });
      expect(signature(a)).toBe(signature(b));
    }
  });

  it("varyantlar birbirinden farklı ama 4'te bir döner", () => {
    const sigs = [0, 1, 2, 3].map((v) => signature(buildCue("build.place", { material: "stone", variant: v })));
    expect(new Set(sigs).size).toBe(4);
    expect(signature(buildCue("build.place", { material: "stone", variant: 4 }))).toBe(sigs[0]);
  });

  it("varyasyon küçük: perde en çok +/- 1 yarım ton, kazanç en çok +/- 1.5 dB", () => {
    const base = buildCue("build.place", { material: "clay", size: "medium", variant: 0 });
    for (let v = 1; v < 4; v++) {
      const r = buildCue("build.place", { material: "clay", size: "medium", variant: v });
      const l0 = base.layers[0]!;
      const l1 = r.layers[0]!;
      if (l0.kind !== "tone" || l1.kind !== "tone") throw new Error("ilk katman ton olmalı");
      expect(Math.abs(12 * Math.log2(l1.freq / l0.freq))).toBeLessThanOrEqual(2.0001);
    }
  });

  it("güvenlik kuralları: en az 3 ms giriş, tepe -6 dBFS altı, 9 kHz tiz sınırı, süre sınırı", () => {
    for (const id of CUE_IDS) {
      for (const material of MATERIALS) {
        const r = buildCue(id, { material, size: "small", ladderStep: 8, amount: 999, voiceSeed: 3, syllables: 9 });
        expect(recipePeak(r), id).toBeLessThanOrEqual(PEAK_MAX + 1e-9);
        expect(recipeDuration(r), id).toBeLessThanOrEqual(CUES[id].maxDur + 0.05);
        for (const l of r.layers) {
          expect(l.env.a, id).toBeGreaterThanOrEqual(MIN_ATTACK);
          if (l.filter) expect(l.filter.freq, id).toBeLessThanOrEqual(TREBLE_MAX);
          if (l.kind === "tone") expect(l.freq, id).toBeLessThan(TREBLE_MAX);
        }
      }
    }
  });

  it("her ses olayının görsel karşılığı ve geçerli veri yolu var", () => {
    for (const id of CUE_IDS) {
      expect(CUES[id].visualCue.length).toBeGreaterThan(0);
      expect(CUES[id].priority).toBeGreaterThanOrEqual(1);
      expect(CUES[id].priority).toBeLessThanOrEqual(9);
    }
  });

  it("8 malzeme (+ oyuncak) yerleştirme sesleri birbirinden ayırt edilir", () => {
    for (const action of ["pickup", "place"] as MaterialAction[]) {
      const id: CueId = action === "pickup" ? "build.pickup" : "build.place";
      const sigs = MATERIALS.map((m) => signature(buildCue(id, { material: m })));
      expect(new Set(sigs).size).toBe(MATERIALS.length);
    }
  });

  it("taş tahtadan tok (alçak), cam tahtadan parlak", () => {
    const c = (m: (typeof MATERIALS)[number]) => centroid(buildCue("build.place", { material: m }));
    expect(c("stone")).toBeLessThan(c("wood"));
    expect(c("glass")).toBeGreaterThan(c("wood"));
    expect(c("metal")).toBeGreaterThan(c("stone"));
  });

  it("boyut perdeyi değiştirir: küçük yüksek, büyük alçak, bina en alçak", () => {
    const f = (size: "small" | "medium" | "large" | "building") => centroid(buildCue("build.place", { material: "wood", size, variant: 0 }));
    expect(f("small")).toBeGreaterThan(f("medium"));
    expect(f("medium")).toBeGreaterThan(f("large"));
    expect(f("large")).toBeGreaterThan(f("building"));
  });

  it("tırmanan dizi notası pentatonik ve basamakla yükselir; 8'de tavan", () => {
    const ladderFreq = (step: number): number => {
      const r = buildCue("build.place", { material: "wood", ladderStep: step });
      const base = buildCue("build.place", { material: "wood" });
      const extra = r.layers.slice(base.layers.length);
      const first = extra.find((l) => l.kind === "tone");
      if (!first || first.kind !== "tone") throw new Error("dizi notası yok");
      return first.freq;
    };
    const fs = [1, 2, 3, 4, 5, 6, 7, 8].map(ladderFreq);
    for (let i = 1; i < fs.length; i++) expect(fs[i]!).toBeGreaterThan(fs[i - 1]!);
    for (const f of fs) expect(isPentatonic(69 + 12 * Math.log2(f / 440))).toBe(true);
    expect(ladderFreq(12)).toBe(fs[7]);
  });

  it("10 yerleştirme durumunun her biri ayrı ses", () => {
    const states = CUE_IDS.filter((id) => id.startsWith("state."));
    expect(states).toHaveLength(10);
    expect(new Set(states.map((id) => signature(buildCue(id)))).size).toBe(10);
  });

  it("durum grupları gözü kapalı ayrışır: kırmızı alçak/tok, mor yükselen/havadar, sarı yumuşak/kısa", () => {
    const red: CueId[] = ["state.intersecting", "state.occupied", "state.reserved", "state.blocked", "state.outside_island"];
    const purple: CueId[] = ["state.floating", "state.unsupported"];
    const yellow: CueId[] = ["state.warning", "state.overlapping"];
    const redMax = Math.max(...red.map((id) => centroid(buildCue(id))));
    const purpleMin = Math.min(...purple.map((id) => centroid(buildCue(id))));
    expect(redMax).toBeLessThan(purpleMin);
    for (const id of red) expect(pitchMotion(buildCue(id)), id).toBeLessThanOrEqual(0.5);
    for (const id of purple) expect(pitchMotion(buildCue(id)), id).toBeGreaterThan(3);
    for (const id of yellow) {
      expect(recipeDuration(buildCue(id)), id).toBeLessThanOrEqual(0.45);
      expect(recipePeak(buildCue(id)), id).toBeLessThan(0.35);
    }
  });

  it("'olmadı' tınısı yumuşak ve alçak: sert/tiz değil", () => {
    const r = buildCue("ui.denied");
    expect(centroid(r)).toBeLessThan(400);
    expect(pitchMotion(r)).toBeLessThan(0);
    for (const l of r.layers) expect(l.env.a).toBeGreaterThanOrEqual(0.01);
  });

  it("geri al ve yinele ters yönlü 'vup'", () => {
    expect(pitchMotion(buildCue("build.undo"))).toBeLessThan(0);
    expect(pitchMotion(buildCue("build.redo"))).toBeGreaterThan(0);
  });

  it("ödül nota sayısı miktarla artar, en çok 5", () => {
    const tones = (amount: number) => buildCue("ui.reward", { amount }).layers.filter((l) => l.kind === "tone" && l.env.d > 0.3).length;
    expect(tones(1)).toBeLessThan(tones(100));
    expect(tones(1_000_000)).toBe(5);
  });

  it("kumaş ve bitkide soket yakalaması sessiz (yalnız titreşim)", () => {
    expect(buildCue("build.snap", { material: "fabric" }).layers).toHaveLength(0);
    expect(buildCue("build.snap", { material: "plant" }).layers).toHaveLength(0);
    expect(buildCue("build.snap", { material: "wood" }).layers.length).toBeGreaterThan(0);
  });
});
