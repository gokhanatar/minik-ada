import { createRegistry, Store, world, type TxRecord } from "@minik/core";
import type { ContentDb } from "@minik/content";
import type { SaveRoot } from "@minik/schema";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "./content-fixture";

/** Dünya zamanı (docs/08 §3.12, K16): gün evresi, Gök Kadranı, hava, mevsim. Gerçek saat yok. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const MIN = 60_000;
const OBS = "bld.knowledge.observatory_01";

function withObservatory(root: SaveRoot, level: number, spec?: string): SaveRoot {
  const idTable = root.idTable.includes(OBS) ? root.idTable : [...root.idTable, OBS];
  const defIx = idTable.indexOf(OBS);
  return { ...root, idTable, buildings: [...root.buildings.filter((b) => b.defIx !== defIx), { objectUid: 77_000, defIx, level, ...(spec ? { spec } : {}) }] };
}

const dial = (s: Store, phase: string, weather: string) => s.dispatch({ type: "world.setSkyDial", payload: { phase, weather } });

describe("gün evresi", () => {
  it("40 dk döngü: gün doğumu 5, gündüz 18, gün batımı 5, gece 12 dk; sınırlar", () => {
    const root = newGameStore(content).getRoot();
    const at = (ms: number) => world.dayPhase(root, ms);
    expect(at(0)).toBe("sunrise");
    expect(at(5 * MIN - 1)).toBe("sunrise");
    expect(at(5 * MIN)).toBe("day");
    expect(at(23 * MIN - 1)).toBe("day");
    expect(at(23 * MIN)).toBe("sunset");
    expect(at(28 * MIN - 1)).toBe("sunset");
    expect(at(28 * MIN)).toBe("night");
    expect(at(40 * MIN - 1)).toBe("night");
    expect(at(40 * MIN)).toBe("sunrise");
    expect(world.clockAt(root, 40 * MIN + 7)).toEqual({ day: 1, cycleMs: 7 });
  });

  it("skyState: evre içi t 0..1023, ışık anahtarı, gün", () => {
    const root = newGameStore(content).getRoot();
    expect(world.skyState(root, 5 * MIN)).toMatchObject({ phase: "day", lightKey: "lut.day_01", t: 0, day: 0, phaseOverride: false });
    expect(world.skyState(root, 23 * MIN - 1).t).toBe(1023);
    expect(world.skyState(root, 14 * MIN).t).toBe(512);
    expect(world.skyState(root, 30 * MIN).lightKey).toBe("lut.night_01");
    expect(world.skyState(root, 0).lightKey).toBe("lut.dawn_01");
    expect(world.skyState(root, 25 * MIN).lightKey).toBe("lut.dusk_01");
    for (let ms = 0; ms < 2 * world.CYCLE_MS; ms += 37_000) {
      const t = world.skyState(root, ms).t;
      expect(Number.isInteger(t) && t >= 0 && t <= 1023).toBe(true);
    }
  });
});

describe("hava", () => {
  it("(tohum, gün) ile belirleyici; kar yalnızca kış görünümünde; çeşitlilik var", () => {
    const seen = new Set<string>();
    for (let d = 0; d < 400; d++) {
      const w = world.naturalWeather(11, d);
      expect(world.naturalWeather(11, d)).toBe(w);
      expect(w).not.toBe("snow");
      seen.add(w);
    }
    expect([...seen].sort()).toEqual(["clear", "fog", "rain"]);
    let snow = 0;
    for (let d = 0; d < 400; d++) if (world.naturalWeather(11, d, "winter") === "snow") snow++;
    expect(snow).toBeGreaterThan(0);
    const root = newGameStore(content).getRoot();
    expect(world.skyState(root, 3 * world.CYCLE_MS + 10).weather).toBe(world.naturalWeather(root.meta.rng.seed, 3));
  });
});

describe("Gök Kadranı", () => {
  it("Gözlemevi yokken kilitli; L1 evre, L2 üç hava ön ayarı (kar yok); seçim doğal akışı geçersiz kılar; auto kaldırır", () => {
    const s = newGameStore(content, { gameClock: () => 10 * MIN });
    expect(dial(s, "night", "auto")).toMatchObject({ ok: false, code: "locked" });
    expect(dial(s, "auto", "auto").ok).toBe(true);

    s.reset(withObservatory(s.getRoot(), 1));
    expect(world.skyDialAccess(s.getRoot(), content)).toEqual({ phase: true, weathers: [] });
    expect(dial(s, "night", "rain")).toMatchObject({ ok: false, code: "locked" });
    const undo = s.getRoot().undo.length;
    expect(dial(s, "night", "auto").ok).toBe(true);
    expect(s.getRoot().undo.length).toBe(undo);
    expect(world.dayPhase(s.getRoot(), 10 * MIN)).toBe("night");
    expect(world.skyState(s.getRoot(), 10 * MIN)).toMatchObject({ phase: "night", lightKey: "lut.night_01", t: 512, phaseOverride: true, weatherOverride: false });

    s.reset(withObservatory(s.getRoot(), 2));
    expect(world.skyDialAccess(s.getRoot(), content).weathers).toEqual(["clear", "rain", "fog"]);
    expect(dial(s, "night", "snow")).toMatchObject({ ok: false, code: "locked" });
    expect(dial(s, "sunset", "fog").ok).toBe(true);
    expect(s.getRoot().meta.clock).toMatchObject({ phaseOverride: "sunset", weatherOverride: "fog" });
    expect(world.skyState(s.getRoot(), 0)).toMatchObject({ phase: "sunset", weather: "fog" });
    expect(dial(s, "auto", "auto").ok).toBe(true);
    expect(s.getRoot().meta.clock.phaseOverride).toBeUndefined();
    expect(s.getRoot().meta.clock.weatherOverride).toBeUndefined();
    expect(world.dayPhase(s.getRoot(), 10 * MIN)).toBe("day");
    expect(dial(s, "noon", "auto")).toMatchObject({ ok: false, code: "bad_payload" });
  });

  it("L4 Hava İstasyonu (docs/11) karı da açar; Yıldız Evi açmaz (uzmanlık önekli anahtar yalnız kendi uzmanlığında)", () => {
    const s = newGameStore(content);
    s.reset(withObservatory(s.getRoot(), 4, "star_house"));
    expect(world.skyDialAccess(s.getRoot(), content).weathers).toEqual(["clear", "rain", "fog"]);
    expect(dial(s, "auto", "snow")).toMatchObject({ ok: false, code: "locked" });
    s.reset(withObservatory(s.getRoot(), 4, "weather_station"));
    expect(world.skyDialAccess(s.getRoot(), content).weathers).toEqual(["clear", "rain", "fog", "snow"]);
    expect(dial(s, "auto", "snow").ok).toBe(true);
    expect(world.skyState(s.getRoot(), 0).weather).toBe("snow");
  });
});

describe("mevsim", () => {
  const settings = (root: SaveRoot, seasonMode: SaveRoot["player"]["settings"]["seasonMode"]): SaveRoot => ({ ...root, player: { ...root.player, settings: { ...root.player.settings, seasonMode } } });

  it("kuzey/güney yarımküre, auto ipucu, fixed görünüm kapalı", () => {
    const base = newGameStore(content).getRoot();
    const north = settings(base, "north");
    const south = settings(base, "south");
    const months = [1, 2, 3, 5, 6, 8, 9, 11, 12].map((m) => world.season(north, { year: 2027, month: m, day: 15 }).season);
    expect(months).toEqual(["winter", "winter", "spring", "spring", "summer", "summer", "autumn", "autumn", "winter"]);
    expect(world.season(south, { year: 2027, month: 1, day: 1 })).toEqual({ season: "summer", look: "summer", hemisphere: "south" });
    expect(world.season(south, { year: 2027, month: 4, day: 1 }).season).toBe("autumn");
    expect(world.season(base, { year: 2027, month: 7, day: 1 }).season).toBe("summer");
    expect(world.season(base, { year: 2027, month: 7, day: 1, hemisphere: "south" }).season).toBe("winter");
    expect(world.season(north, { year: 2027, month: 7, day: 1, hemisphere: "south" }).season).toBe("summer");
    expect(world.season(settings(base, "fixed"), { year: 2027, month: 12, day: 24 })).toEqual({ season: "winter", look: null, hemisphere: "north" });
  });
});

describe("saat eşitlemesi ve yeniden oynatma", () => {
  it("world.sync konumu meta.clock'a yazar; evre sürekliliği korunur; gün başı olayı", () => {
    let t = 0;
    const s = newGameStore(content, { gameClock: () => t });
    t = 41 * MIN;
    const before = s.getRoot();
    const r = s.dispatch({ type: "world.sync", payload: {} }, "system");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.events.map((e) => e.type)).toEqual(["world.dayStarted", "world.phaseChanged"]);
    const after = s.getRoot();
    expect(after.meta.clock).toMatchObject({ cycleMs: MIN, dayCount: 1 });
    expect(after.world).toMatchObject({ anchorMs: 41 * MIN, dayPhase: "sunrise" });
    for (const ms of [41 * MIN, 50 * MIN, 79 * MIN, 123 * MIN]) {
      expect(world.dayPhase(after, ms)).toBe(world.dayPhase(before, ms));
      expect(world.skyState(after, ms)).toEqual(world.skyState(before, ms));
    }
    // Oyun saati geri giderse (eski kayıt) konum geri sarılmaz.
    t = 10 * MIN;
    expect(s.dispatch({ type: "world.sync", payload: {} }, "system").ok).toBe(true);
    expect(world.clockAt(s.getRoot(), 10 * MIN)).toEqual({ day: 1, cycleMs: MIN });
  });

  it("aynı günlük -> aynı durum (oyun saati günlükten gelir)", () => {
    let t = 0;
    const start = withObservatory(newGameStore(content).getRoot(), 2);
    const s = new Store(createRegistry(), start, { dev: true, content, gameClock: () => t });
    const records: TxRecord[] = [];
    s.onCommit((r) => records.push(r));
    for (const [ms, cmd] of [
      [3 * MIN, { type: "world.sync", payload: {} }],
      [9 * MIN, { type: "world.setSkyDial", payload: { phase: "night", weather: "rain" } }],
      [90 * MIN, { type: "world.sync", payload: { look: "winter" } }],
      [95 * MIN, { type: "world.setSkyDial", payload: { phase: "auto", weather: "auto" } }],
      [200 * MIN, { type: "world.sync", payload: {} }],
    ] as const) {
      t = ms;
      expect(s.dispatch(cmd, "system").ok).toBe(true);
    }
    t = 999 * MIN; // yeniden oynatma gerçek oyun saatini değil kaydı kullanır
    const r = new Store(createRegistry(), start, { dev: true, content, gameClock: () => t });
    for (const rec of records) expect(r.replay(rec).ok).toBe(true);
    expect(r.getRoot()).toEqual(s.getRoot());
    expect(world.skyState(r.getRoot(), 250 * MIN)).toEqual(world.skyState(s.getRoot(), 250 * MIN));
  });
});
