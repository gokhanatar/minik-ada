import { describe, expect, it } from "vitest";
import { isPentatonic } from "../theory";
import { MusicConductor, type MusicContext } from "./conductor";
import { ACTIVITIES, applyVariant, BARS, bpmFor, cueMelody, getPattern, PATTERN_COUNT, patternIsValid, PHASES, ZONES } from "./patterns";
import { barNotes } from "./schedule";

const ctx0: MusicContext = { zone: "island", phase: "day", activity: null, editor: false };

describe("müzik kalıpları", () => {
  it("tüm kalıplar: 8 ölçü, yalnız pentatonik sesler, yoğunluk sınırında", () => {
    const all = [
      ...Array.from({ length: PATTERN_COUNT.base }, (_x, i) => getPattern("base", "base", i)),
      ...ZONES.flatMap((z) => Array.from({ length: PATTERN_COUNT.zone }, (_x, i) => getPattern("zone", z, i))),
      ...PHASES.flatMap((p) => Array.from({ length: PATTERN_COUNT.phase }, (_x, i) => getPattern("phase", p, i))),
      ...ACTIVITIES.flatMap((a) => Array.from({ length: PATTERN_COUNT.event }, (_x, i) => getPattern("event", a, i))),
    ];
    expect(all.length).toBe(6 + 8 * 3 + 4 * 3 + 5 * 2);
    for (const p of all) {
      expect(p.bars).toBe(BARS);
      expect(patternIsValid(p), p.id).toBe(true);
      expect(p.tracks.some((t) => t.notes.length > 0), p.id).toBe(true);
    }
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
  });

  it("kalıplar deterministik ve temel kalıplar birbirinden farklı", () => {
    expect(JSON.stringify(getPattern("base", "base", 2))).toBe(JSON.stringify(getPattern("base", "base", 8)));
    const sigs = Array.from({ length: 6 }, (_x, i) => JSON.stringify(getPattern("base", "base", i).tracks));
    expect(new Set(sigs).size).toBe(6);
  });

  it("süsleme varyantları farklı ve tonda kalır", () => {
    const notes = getPattern("phase", "day", 0).tracks[0]!.notes;
    const v1 = applyVariant(notes, 1);
    const v2 = applyVariant(notes, 2);
    expect(v1.length).toBeLessThan(notes.length);
    expect(JSON.stringify(v2)).not.toBe(JSON.stringify(notes));
    for (const n of [...v1, ...v2]) expect(isPentatonic(n.midi)).toBe(true);
  });

  it("işaret ezgisi yalnız gün batımı ve gece; tonda", () => {
    expect(cueMelody("day")).toBeNull();
    expect(cueMelody("sunrise")).toBeNull();
    for (const p of ["sunset", "night"] as const) for (const n of cueMelody(p)!.notes) expect(isPentatonic(n.midi)).toBe(true);
  });

  it("tempo: 84, gece 72", () => {
    expect(bpmFor("day")).toBe(84);
    expect(bpmFor("night")).toBe(72);
  });

  it("ölçü notaları ölçü içinde ve zamana göre sıralı", () => {
    const notes = barNotes([{ slot: "base", key: "base", ix: 0, variant: 0 }, { slot: "zone", key: "home", ix: 1, variant: 0 }], 3, 84, 100);
    const barDur = (4 * 60) / 84;
    for (const n of notes) {
      expect(n.t).toBeGreaterThanOrEqual(100);
      expect(n.t).toBeLessThan(100 + barDur);
    }
    for (let i = 1; i < notes.length; i++) expect(notes[i]!.t).toBeGreaterThanOrEqual(notes[i - 1]!.t);
  });
});

describe("müzik yönetmeni", () => {
  it("30 dk simülasyon: aynı kalıp art arda 0 kez; nefes 20-40 sn; 3-5 kalıpta bir nefes", () => {
    const c = new MusicConductor(1234, ctx0);
    let t = 0;
    let lastBase = -1;
    let run = 0;
    let repeats = 0;
    let breaths = 0;
    const lastLayer = new Map<string, number>();
    while (t < 30 * 60) {
      const p = c.startPhrase(t);
      if (p.kind === "breath") {
        expect(p.seconds).toBeGreaterThanOrEqual(20);
        expect(p.seconds).toBeLessThanOrEqual(40);
        expect(run).toBeGreaterThanOrEqual(3);
        expect(run).toBeLessThanOrEqual(5);
        run = 0;
        breaths++;
        t += p.seconds;
        continue;
      }
      run++;
      if (p.base.ix === lastBase) repeats++;
      lastBase = p.base.ix;
      for (const l of c.layersAt(t)) {
        const k = `${l.slot}:${l.key}`;
        if (lastLayer.get(k) === l.ix) repeats++;
        lastLayer.set(k, l.ix);
      }
      t += (BARS * 4 * 60) / p.bpm;
    }
    expect(repeats).toBe(0);
    expect(breaths).toBeGreaterThan(10);
  });

  it("temel + en çok 2 katman; öncelik etkinlik > evre geçişi > bölge > evre", () => {
    const c = new MusicConductor(7, { ...ctx0, zone: "home" });
    c.startPhrase(0);
    expect(c.layersAt(0).map((l) => l.slot)).toEqual(["zone", "phase"]);
    c.setContext({ activity: "sport" }, 100);
    c.startPhrase(100);
    expect(c.layersAt(100).map((l) => l.slot)).toEqual(["event", "zone"]);
    c.setContext({ phase: "sunset" }, 200);
    c.startPhrase(200);
    expect(c.layersAt(210).map((l) => `${l.slot}:${l.key}`)).toEqual(["event:sport", "phase:sunset"]);
    c.setContext({ activity: null }, 300);
    c.startPhrase(300);
    expect(c.layersAt(300).map((l) => l.slot)).toEqual(["zone", "phase"]);
  });

  it("bölge katmanı 4 sn sabit kalınca değişir (hızlı kaydırmada zıplamaz)", () => {
    const c = new MusicConductor(9, ctx0);
    c.setContext({ zone: "nature" }, 10);
    expect(c.zoneAt(12)).toBe("island");
    c.setContext({ zone: "shore" }, 12);
    expect(c.zoneAt(15)).toBe("island");
    expect(c.zoneAt(16.1)).toBe("shore");
  });

  it("gün batımı ve gece işaret ezgisi bir kez çalar", () => {
    const c = new MusicConductor(3, ctx0);
    c.startPhrase(0);
    c.setContext({ phase: "sunset" }, 10);
    const a = c.startPhrase(20);
    const b = c.startPhrase(40);
    const cues = [a, b].map((p) => (p.kind === "music" ? p.cue : "breath"));
    expect(cues.filter((x) => x === "sunset")).toHaveLength(1);
  });

  it("editörde yalnız temel katman; 10 dk sonra nefes 40-80 sn", () => {
    const c = new MusicConductor(5, { ...ctx0, editor: true }, 0);
    expect(c.layersAt(0)).toEqual([]);
    let t = 700;
    for (let i = 0; i < 12; i++) {
      const p = c.startPhrase(t);
      if (p.kind === "breath") {
        expect(p.seconds).toBeGreaterThanOrEqual(40);
        expect(p.seconds).toBeLessThanOrEqual(80);
      }
      t += 25;
    }
  });
});
