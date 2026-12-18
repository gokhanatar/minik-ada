import type { ContentDb } from "@minik/content";
import { AS_THRESHOLDS, minigame, quest, Store, type Command } from "@minik/core";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

/** Minigames (docs/66 İP-19): fish/shell, rhythm/record, Music Studio layer preference. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const SIKKE = "cur.soft.sikke_01";
let synthetic = 300_000;
const ok = (s: Store, type: string, payload: unknown, origin: "player" | "system" | "debug" = "player") => {
  const r = s.dispatch({ type, payload } as Command, origin);
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};
const found = (s: Store, id: string) => {
  const r = s.getRoot();
  return (r.collections.found ?? []).includes(r.idTable.indexOf(id));
};
const coins = (s: Store) => {
  const r = s.getRoot();
  return r.wallet.currencies[String(r.idTable.indexOf(SIKKE))] ?? 0;
};
const reachAs = (s: Store, as: number) => {
  const need = AS_THRESHOLDS[as]! - s.getRoot().islands[0]!.cp;
  if (need > 0) ok(s, "progression.markUnique", { defIx: synthetic++, cp: need }, "debug");
};
const buildingUid = (s: Store, id: string) => {
  const r = s.getRoot();
  return r.buildings.find((b) => b.defIx === r.idTable.indexOf(id))!.objectUid;
};

function withBuilding(id: string, as: number, pos: [number, number, number]): { s: Store; uid: number } {
  const s = newGameStore(content);
  fundStore(s, 400);
  ok(s, "economy.grant", { id: SIKKE, n: 50_000, reason: "test" }, "system");
  for (const r of ["res.proc.plank_01", "res.proc.brick_01", "res.proc.cloth_01", "res.proc.glass_01"]) ok(s, "economy.grant", { id: r, n: 200, reason: "test" }, "system");
  reachAs(s, as);
  ok(s, "building.build", { id, pos, yaw: 0 });
  return { s, uid: buildingUid(s, id) };
}

describe("mini oyun içeriği", () => {
  it("balık, kabuk ve plak tanımları var; sayfalar bunları sayar; tablo içerikle tutarlı", () => {
    for (const d of [...minigame.FISH, ...minigame.SHELLS]) expect(content.get(d.id), d.id).toBeDefined();
    for (let i = 0; i < minigame.RECORD_COUNT; i++) expect(content.get(minigame.recordId(i)), String(i)).toBeDefined();
    const entries = (page: string) => content.get<{ entries: { ref: string }[] }>(page)!.entries.map((e) => e.ref);
    expect(entries("col.sea.catches_01")).toHaveLength(12);
    expect([...entries("col.music.day_01"), ...entries("col.music.night_01")]).toEqual([...Array(12)].map((_, i) => minigame.recordId(i)));
  });

  it("her koşul birleşiminde en az iki balık ve iki kabuk adayı var (kaçırma yok)", () => {
    for (const ph of ["sunrise", "day", "sunset", "night"] as const)
      for (const w of ["clear", "rain", "snow", "fog"] as const)
        for (let se = 0; se < 4; se++) {
          expect(minigame.candidates(minigame.FISH, ph, w, se).length).toBeGreaterThanOrEqual(2);
          expect(minigame.candidates(minigame.SHELLS, ph, w, se).length).toBeGreaterThanOrEqual(2);
        }
  });

  it("görev hedefi mini oyun turunu sayar", () => {
    expect(quest.OBJECTIVE_EVENT_MAP.minigame_play.events).toContain("minigame.finished");
  });
});

describe("balık ve kabuk", () => {
  it("iskele yoksa reddedilir; varsa tur bir girdi bulur, ilk keşifte küçük Sikke verir, tekrarında vermez", () => {
    const bare = newGameStore(content);
    expect(bare.dispatch({ type: "minigame.reel", payload: { kind: "fish", uid: 1, island: 0, season: 0 } }).ok).toBe(false);

    const { s, uid } = withBuilding("bld.nature.pier_01", 9, [0, 0, 0]);
    const before = coins(s);
    const r = ok(s, "minigame.reel", { kind: "fish", uid, island: 0, season: 1 });
    const caught = r.events.find((e) => e.type === "minigame.caught")!.data as { item: string; isNew: boolean };
    expect(caught.isNew).toBe(true);
    expect(found(s, caught.item)).toBe(true);
    expect(r.events.map((e) => e.type)).toContain("minigame.finished");
    expect(coins(s)).toBeGreaterThan(before);

    // New entries keep coming until all are found.
    const seen = new Set([caught.item]);
    for (let i = 0; i < 40; i++) {
      const x = ok(s, "minigame.reel", { kind: "fish", uid, island: 0, season: 1 }).events.find((e) => e.type === "minigame.caught")!.data as { item: string; isNew: boolean };
      if (x.isNew) expect(seen.has(x.item)).toBe(false);
      seen.add(x.item);
    }
    const mid = coins(s);
    const again = ok(s, "minigame.reel", { kind: "fish", uid, island: 0, season: 1 }).events.find((e) => e.type === "minigame.caught")!.data as { isNew: boolean };
    if (!again.isNew) expect(coins(s)).toBe(mid);
  });

  it("aynı durumda aynı sonuç (belirlenimci Rng)", () => {
    const pick = () => {
      const { s, uid } = withBuilding("bld.nature.pier_01", 9, [0, 0, 0]);
      return ok(s, "minigame.reel", { kind: "shell", uid, island: 0, season: 2 }).events.find((e) => e.type === "minigame.caught")!.data;
    };
    expect(pick()).toEqual(pick());
  });
});

describe("ritim, plak ve Müzik Stüdyosu", () => {
  it("kalıp plak bulur (record.found) ve girdiyi işaretler; ikinci tamamlama plak vermez", () => {
    const { s, uid } = withBuilding("bld.art.music_studio_01", 15, [0, 0, 0]);
    const r = ok(s, "minigame.rhythm", { pattern: 0, uid, island: 0 });
    expect(r.events.find((e) => e.type === "record.found")?.data).toMatchObject({ record: "item.music.record_01" });
    expect(found(s, "item.music.record_01")).toBe(true);
    const again = ok(s, "minigame.rhythm", { pattern: 0, uid, island: 0 });
    expect(again.events.map((e) => e.type)).not.toContain("record.found");
    expect(again.events.map((e) => e.type)).toContain("minigame.finished");
  });

  it("katman tercihi yalnız bulunmuş plakla açılır; geri alınır", () => {
    const { s, uid } = withBuilding("bld.art.music_studio_01", 15, [0, 0, 0]);
    const set = (base: number, zone = -1) => s.dispatch({ type: "minigame.setAudio", payload: { island: 0, base, zone, phase: 1, event: 1 } });
    expect(set(2).ok).toBe(false);
    ok(s, "minigame.rhythm", { pattern: 2, uid, island: 0 });
    expect(set(2).ok).toBe(true);
    expect(s.getRoot().islands[0]!.audio).toMatchObject({ base: 2 });
    expect(set(-1, 4).ok).toBe(false);
    ok(s, "minigame.rhythm", { pattern: 6 + 4, uid, island: 0 });
    expect(set(2, 4).ok).toBe(true);
    ok(s, "history.undo", { stack: "island" });
    expect(s.getRoot().islands[0]!.audio).toMatchObject({ base: 2, zone: -1 });
  });
});
