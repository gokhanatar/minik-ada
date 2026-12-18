import type { SaveRoot, Spatial } from "@minik/schema";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Command, Origin } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { createProfile } from "../../state/profile";
import { Store } from "../../state/store";
import { createRegistry } from "../index";
import { decodeChunk, isDefaultCells, paintBase, paintOver, RAMP_E, RAMP_N, RAMP_S, RAMP_STEP, RAMP_W, rampValid, terrainLevelAt, terrainOf } from "../../shared/terrain";
import { buildIslandNav, findPath, reachable, refreshIslandNav, walkableAt } from "../../pathing";
import { objectFootprint } from "./occupancy";

const box = (w: number, d: number, rule: Spatial["placementRule"] = "ground", overlapClass: Spatial["overlapClass"] = "solid"): Spatial => ({
  footprint: { w, d },
  collision: [{ min: [-(w * 8) + 1, 0, -(d * 8) + 1], size: [w * 16 - 2, 10, d * 16 - 2] }],
  visualBounds: { min: [-(w * 8), 0, -(d * 8)], size: [w * 16, 10, d * 16] },
  height: 10,
  placementRule: rule,
  layer: 2,
  rotation: { step: 90, axes: "yaw" },
  scaleClass: "FIXED",
  overlapClass,
  cost: 1,
});

const DEFS: Record<string, { spatial: Spatial }> = {
  "deco.test.box_01": { spatial: box(1, 1) },
  "deco.test.long_01": { spatial: box(2, 1) },
  "deco.test.raft_01": { spatial: box(1, 1, "water") },
  "bld.test.hut_01": { spatial: box(2, 2, "ground", "building") },
};
const content: ContentLookup = { get: <T>(id: string) => DEFS[id] as T | undefined, rule: () => undefined };

const newStore = (level = 1) => {
  const root = createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 1, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
  const r: SaveRoot = { ...root, islands: [{ ...root.islands[0]!, level }] };
  return new Store(createRegistry(), r, { dev: true, content });
};

type C = [number, number];
const rect = (x0: number, z0: number, x1: number, z1: number): C[] => {
  const out: C[] = [];
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) out.push([x, z]);
  return out;
};
const run = (s: Store, type: string, payload: object, origin: Origin = "debug") => s.dispatch({ type, payload } as Command, origin);
const lvl = (s: Store, x: number, z: number) => terrainLevelAt(s.getRoot(), x, z);
const undo = (s: Store) => s.dispatch({ type: "history.undo", payload: { stack: "island" } });
const redo = (s: Store) => s.dispatch({ type: "history.redo", payload: { stack: "island" } });
const place = (s: Store, ref: string, x: number, z: number, y = 0) => s.dispatch({ type: "island.placeObject", payload: { ref, pos: [x, y, z], yaw: 0 } });

describe("arazi komutları", () => {
  it("boya: taban ve üst katman; tek komut tek geri al adımı; geri al kimlik", () => {
    const s = newStore();
    const before = s.getRoot().islands[0]!.terrain;
    expect(run(s, "terrain.paint", { cells: rect(-2, -2, 1, 1), layer: "base", paint: 2 }).ok).toBe(true);
    expect(run(s, "terrain.paint", { cells: [[0, 0], [1, 0]], layer: "over", paint: 1 }).ok).toBe(true);
    const t = terrainOf(s.getRoot().islands[0]!);
    expect(paintBase(t.paint(-2, -2))).toBe(2);
    expect(paintOver(t.paint(0, 0))).toBe(1);
    expect(paintBase(t.paint(0, 0))).toBe(2);
    expect(paintBase(t.paint(5, 5))).toBe(0);
    expect(s.getRoot().undo).toHaveLength(2);
    undo(s);
    undo(s);
    expect(s.getRoot().islands[0]!.terrain).toEqual(before);
    redo(s);
    expect(paintBase(terrainOf(s.getRoot().islands[0]!).paint(-2, -2))).toBe(2);
  });

  it("ada dışı hücreler darbeden çıkarılır; hiç geçerli hücre yoksa komut oluşmaz", () => {
    const s = newStore();
    const r = run(s, "terrain.paint", { cells: [[7, 7], [8, 8]], layer: "base", paint: 3 });
    expect(r.ok).toBe(true);
    expect(paintBase(terrainOf(s.getRoot().islands[0]!).paint(7, 7))).toBe(3);
    const st = s.getState();
    const none = run(s, "terrain.paint", { cells: [[8, 8], [20, -20]], layer: "base", paint: 3 });
    expect(none.ok === false && none.code).toBe("TERRAIN_NO_CHANGE");
    expect(none.ok === false && none.reasons).toContain("TERRAIN_OUTSIDE");
    expect(s.getState()).toBe(st);
    expect(run(s, "terrain.paint", { cells: [[7, 7]], layer: "base", paint: 3 }).ok).toBe(false); // no change
    expect(run(s, "terrain.paint", { cells: [[0, 0]], layer: "base", paint: 8 }).ok).toBe(false); // bilinmeyen boya
  });

  it("yükselt/alçalt: hücre başına en çok 1 seviye, aralık 0..3; su ayrı araç", () => {
    const s = newStore();
    const cells = rect(0, 0, 2, 2);
    for (let i = 0; i < 3; i++) expect(run(s, "terrain.setLevel", { cells, delta: 1 }).ok).toBe(true);
    expect(lvl(s, 1, 1)).toBe(3);
    const top = run(s, "terrain.setLevel", { cells, delta: 1 });
    expect(top.ok === false && top.reasons).toContain("TERRAIN_RANGE");
    run(s, "terrain.setLevel", { cells: [[0, 0]], delta: -1 });
    expect(lvl(s, 0, 0)).toBe(2);
    // Even if the same cell appears twice in a stroke, it changes once.
    run(s, "terrain.setLevel", { cells: [[5, 5], [5, 5], [5, 5]], delta: 1 });
    expect(lvl(s, 5, 5)).toBe(1);
    // The height tool does not go below 0.
    const low = run(s, "terrain.setLevel", { cells: [[-3, -3]], delta: -1 });
    expect(low.ok === false && low.reasons).toContain("TERRAIN_RANGE");
    // Water only from a level 0 cell.
    expect(run(s, "terrain.setLevel", { cells: [[-3, -3], [1, 1]], level: -1 }).ok).toBe(true);
    expect(lvl(s, -3, -3)).toBe(-1);
    expect(lvl(s, 1, 1)).toBe(3);
    // Suya delta etki etmez; mutlak seviye suyu doldurur.
    expect(run(s, "terrain.setLevel", { cells: [[-3, -3]], delta: 1 }).ok).toBe(false);
    expect(run(s, "terrain.setLevel", { cells: [[-3, -3]], level: 0 }).ok).toBe(true);
    expect(lvl(s, -3, -3)).toBe(0);
  });

  it("suya çevrilen hücrede üst boya silinir, geri alınca döner", () => {
    const s = newStore();
    run(s, "terrain.paint", { cells: [[2, 2]], layer: "over", paint: 2 });
    run(s, "terrain.setLevel", { cells: [[2, 2]], level: -1 });
    expect(paintOver(terrainOf(s.getRoot().islands[0]!).paint(2, 2))).toBe(0);
    const over = run(s, "terrain.paint", { cells: [[2, 2]], layer: "over", paint: 2 });
    expect(over.ok === false && over.reasons).toContain("PAINT_OVER_WATER");
    undo(s);
    expect(paintOver(terrainOf(s.getRoot().islands[0]!).paint(2, 2))).toBe(2);
  });

  it("araç kapıları yalnızca oyuncu komutunda: boya AS 9, yükseklik AS 14, su AS 16; düzle serbest", () => {
    const s = newStore(1);
    const p = run(s, "terrain.paint", { cells: [[0, 0]], layer: "base", paint: 1 }, "player");
    expect(p.ok === false && p.code).toBe("TERRAIN_LOCKED");
    expect(run(s, "terrain.setLevel", { cells: [[0, 0]], delta: 1 }, "player").ok).toBe(false);
    expect(run(s, "terrain.setLevel", { cells: [[0, 0]], delta: 1 }, "debug").ok).toBe(true);
    expect(run(s, "terrain.flatten", { cells: [[0, 0], [1, 0], [2, 0]] }, "player").ok).toBe(true);
    const s14 = newStore(14);
    expect(run(s14, "terrain.paint", { cells: [[0, 0]], layer: "base", paint: 1 }, "player").ok).toBe(true);
    expect(run(s14, "terrain.setLevel", { cells: [[0, 0]], delta: 1 }, "player").ok).toBe(true);
    expect(run(s14, "terrain.setLevel", { cells: [[3, 3]], level: -1 }, "player").ok).toBe(false);
    expect(run(newStore(16), "terrain.setLevel", { cells: [[3, 3]], level: -1 }, "player").ok).toBe(true);
  });

  it("düzle: çoğunluk seviyesi, eşitlikte alçak", () => {
    const s = newStore();
    run(s, "terrain.setLevel", { cells: [[0, 0], [1, 0]], level: 2 });
    run(s, "terrain.setLevel", { cells: [[2, 0], [3, 0]], level: 1 });
    run(s, "terrain.flatten", { cells: rect(0, 0, 3, 0) });
    expect([0, 1, 2, 3].map((x) => lvl(s, x, 0))).toEqual([1, 1, 1, 1]);
    run(s, "terrain.setLevel", { cells: [[0, 0], [1, 0], [2, 0]], level: 3 });
    run(s, "terrain.flatten", { cells: rect(0, 0, 3, 0) });
    expect([0, 1, 2, 3].map((x) => lvl(s, x, 0))).toEqual([3, 3, 3, 3]);
  });
});

describe("nesne altındaki hücre korunur", () => {
  it("ayak izi hücreleri değişmez (T3), kalan hücreler uygulanır", () => {
    const s = newStore();
    expect(place(s, "deco.test.box_01", 8, 8).ok).toBe(true); // cell (0,0)
    const r = run(s, "terrain.setLevel", { cells: rect(0, 0, 1, 0), delta: 1 });
    expect(r.ok).toBe(true);
    expect(lvl(s, 0, 0)).toBe(0);
    expect(lvl(s, 1, 0)).toBe(1);
    const only = run(s, "terrain.setLevel", { cells: [[0, 0]], delta: 1 });
    expect(only.ok === false && only.reasons).toEqual(["TERRAIN_SPLITS_OBJECT"]);
    const water = run(s, "terrain.setLevel", { cells: [[0, 0]], level: -1 });
    expect(water.ok === false && water.reasons).toEqual(["TERRAIN_WATER_UNDER_OBJECT"]);
    // Paint is free under objects.
    expect(run(s, "terrain.paint", { cells: [[0, 0]], layer: "base", paint: 4 }).ok).toBe(true);
  });

  it("bina arsası T2", () => {
    const s = newStore();
    expect(place(s, "bld.test.hut_01", 0, 0).ok).toBe(true);
    const r = run(s, "terrain.setLevel", { cells: [[-1, -1]], delta: 1 });
    expect(r.ok === false && r.reasons).toEqual(["TERRAIN_UNDER_BUILDING"]);
  });

  it("su kurallı nesne su hücresinde durur ve hücreyi korur", () => {
    const s = newStore();
    run(s, "terrain.setLevel", { cells: [[3, 3]], level: -1 });
    expect(place(s, "deco.test.raft_01", 3 * 16 + 8, 3 * 16 + 8, 0).ok).toBe(false); // water surface -4
    expect(place(s, "deco.test.raft_01", 3 * 16 + 8, 3 * 16 + 8, -4).ok).toBe(true);
    expect(run(s, "terrain.setLevel", { cells: [[3, 3]], level: 0 }).ok).toBe(false);
  });
});

describe("rampa ve komşu fark kuralı", () => {
  it("rampa tablosu: 4 yön x çıkış komşusu farkı; yalnızca fark tam 1 geçerli", () => {
    const dirs = [RAMP_N, RAMP_E, RAMP_S, RAMP_W];
    for (const dir of dirs) {
      for (const exitLevel of [-1, 0, 1, 2, 3]) {
        const s = newStore();
        const [dx, dz] = RAMP_STEP[dir]!;
        if (exitLevel !== 0) run(s, "terrain.setLevel", { cells: [[dx, dz]], level: exitLevel === -1 ? -1 : exitLevel });
        const r = run(s, "terrain.setRamp", { cell: [0, 0], dir });
        expect(r.ok, `yön ${dir} çıkış ${exitLevel}`).toBe(exitLevel === 1);
        if (!r.ok) expect(r.reasons).toEqual(["RAMP_INVALID"]);
      }
    }
  });

  it("giriş komşusu aynı seviyede olmalı; su ile kara arasında rampa olmaz", () => {
    const s = newStore();
    run(s, "terrain.setLevel", { cells: [[1, 0]], level: 1 });
    run(s, "terrain.setLevel", { cells: [[-1, 0]], level: -1 });
    expect(run(s, "terrain.setRamp", { cell: [0, 0], dir: RAMP_E }).ok).toBe(false);
    run(s, "terrain.setLevel", { cells: [[-1, 0]], level: 0 });
    expect(run(s, "terrain.setRamp", { cell: [0, 0], dir: RAMP_E }).ok).toBe(true);
    expect(terrainOf(s.getRoot().islands[0]!).ramp(0, 0)).toBe(RAMP_E);
  });

  it("komşu seviyesi değişince geçersizleşen rampa aynı komutta kalkar; geri al geri getirir", () => {
    const s = newStore();
    run(s, "terrain.setLevel", { cells: [[1, 0]], level: 1 });
    run(s, "terrain.setRamp", { cell: [0, 0], dir: RAMP_E });
    const r = run(s, "terrain.setLevel", { cells: [[1, 0]], delta: 1 });
    expect(r.ok).toBe(true);
    expect(terrainOf(s.getRoot().islands[0]!).ramp(0, 0)).toBe(0);
    undo(s);
    expect(terrainOf(s.getRoot().islands[0]!).ramp(0, 0)).toBe(RAMP_E);
    expect(lvl(s, 1, 0)).toBe(1);
  });

  it("rampa üstüne nesne konmaz (T10); nesne olan hücreye rampa konmaz", () => {
    const s = newStore();
    run(s, "terrain.setLevel", { cells: [[1, 0], [1, 1]], level: 1 });
    run(s, "terrain.setRamp", { cell: [0, 0], dir: RAMP_E });
    const p = place(s, "deco.test.box_01", 8, 8);
    expect(p.ok === false && p.reasons).toContain("TERRAIN_SLOPE");
    expect(place(s, "deco.test.box_01", 8, 24).ok).toBe(true); // cell (0,1)
    const r = run(s, "terrain.setRamp", { cell: [0, 1], dir: RAMP_E });
    expect(r.ok === false && r.reasons).toEqual(["TERRAIN_SLOPE"]);
  });
});

/** Invariants: no impossible geometry, objects on flat ground, canonical save. */
function checkInvariants(root: SaveRoot): string[] {
  const bad: string[] = [];
  const island = root.islands[0]!;
  const t = terrainOf(island);
  const keys = new Set<string>();
  let prev = "";
  for (const c of island.terrain) {
    const k = `${c.px},${c.pz}`;
    if (keys.has(k)) bad.push(`çift chunk ${k}`);
    keys.add(k);
    const order = `${String(c.px + 10).padStart(2, "0")},${String(c.pz + 10).padStart(2, "0")}`;
    if (order < prev) bad.push(`sıra ${k}`);
    prev = order;
    const d = decodeChunk(c);
    if (d.repaired) bad.push(`onarım ${k}`);
    if (isDefaultCells(d)) bad.push(`varsayılan chunk yazılmış ${k}`);
    for (let i = 0; i < 64; i++) {
      const x = c.px * 8 + (i % 8);
      const z = c.pz * 8 + Math.floor(i / 8);
      const h = d.h[i]!;
      if (h < -1 || h > 3) bad.push(`seviye ${x},${z}`);
      if (d.ramp[i] && !rampValid(t, x, z, d.ramp[i]!)) bad.push(`rampa ${x},${z}`);
      if (h < 0 && paintOver(d.paint[i]!)) bad.push(`suda üst boya ${x},${z}`);
    }
  }
  for (const o of island.objects) {
    const ref = root.idTable[o[1]]!;
    const sp = DEFS[ref]!.spatial;
    const cells = objectFootprint(sp, [o[2], o[3], o[4]], o[5]);
    const levels = new Set(cells.map(([x, z]) => t.level(x, z)));
    if (levels.size !== 1) bad.push(`eğri zemin ${o[0]}`);
    const h = [...levels][0]!;
    if (sp.placementRule === "ground" && (h < 0 || o[3] !== h * 8)) bad.push(`zemin ${o[0]}`);
    if (sp.placementRule === "water" && (h !== -1 || o[3] !== -4)) bad.push(`su ${o[0]}`);
    if (cells.some(([x, z]) => t.ramp(x, z))) bad.push(`rampada ${o[0]}`);
  }
  return bad;
}

describe("özellik: rastgele darbe dizileri", () => {
  const cellArb = fc.tuple(fc.integer({ min: -10, max: 9 }), fc.integer({ min: -10, max: 9 }));
  const cellsArb = fc.array(cellArb, { minLength: 1, maxLength: 12 });
  const opArb = fc.oneof(
    fc.record({ k: fc.constant("paint" as const), cells: cellsArb, layer: fc.constantFrom("base" as const, "over" as const), paint: fc.integer({ min: 0, max: 7 }) }),
    fc.record({ k: fc.constant("delta" as const), cells: cellsArb, delta: fc.constantFrom(1 as const, -1 as const) }),
    fc.record({ k: fc.constant("level" as const), cells: cellsArb, level: fc.integer({ min: -1, max: 3 }) }),
    fc.record({ k: fc.constant("flatten" as const), cells: cellsArb }),
    fc.record({ k: fc.constant("ramp" as const), cell: cellArb, dir: fc.integer({ min: 0, max: 4 }) }),
    fc.record({ k: fc.constant("place" as const), cell: cellArb, ref: fc.constantFrom("deco.test.box_01", "deco.test.long_01", "deco.test.raft_01") }),
    fc.record({ k: fc.constant("undo" as const) }),
    fc.record({ k: fc.constant("redo" as const) }),
  );

  it("her adımdan sonra her hücre geçerli; tümü geri alınınca başlangıç arazisi", () => {
    fc.assert(
      fc.property(fc.array(opArb, { minLength: 1, maxLength: 40 }), (ops) => {
        const s = newStore();
        const start = s.getRoot().islands[0]!.terrain;
        for (const op of ops) {
          switch (op.k) {
            case "paint":
              run(s, "terrain.paint", { cells: op.cells, layer: op.layer, paint: op.layer === "over" ? op.paint % 5 : op.paint });
              break;
            case "delta":
              run(s, "terrain.setLevel", { cells: op.cells, delta: op.delta });
              break;
            case "level":
              run(s, "terrain.setLevel", { cells: op.cells, level: op.level });
              break;
            case "flatten":
              run(s, "terrain.flatten", { cells: op.cells });
              break;
            case "ramp":
              run(s, "terrain.setRamp", { cell: op.cell, dir: op.dir });
              break;
            case "place": {
              const [x, z] = op.cell;
              const h = lvl(s, x, z);
              place(s, op.ref, x * 16 + 8, z * 16 + 8, h < 0 ? -4 : h * 8);
              break;
            }
            case "undo":
              undo(s);
              break;
            case "redo":
              redo(s);
              break;
          }
          const bad = checkInvariants(s.getRoot());
          if (bad.length) throw new Error(`${op.k}: ${bad.slice(0, 5).join("; ")}`);
        }
        while (undo(s).ok);
        expect(s.getRoot().islands[0]!.terrain).toEqual(start);
        expect(s.getRoot().islands[0]!.objects).toEqual([]);
      }),
      { numRuns: 120 },
    );
  });
});

describe("yol bulma kancası (docs/17 §3.7)", () => {
  it("su yürünmez; seviye farkı rampasız geçilmez, rampa ekseninden geçilir", () => {
    const s = newStore();
    const nav = buildIslandNav(s.getRoot(), content);
    expect(findPath(nav.grid, [-4, 0], [3, 0])).not.toBeNull();
    // Raise the x = 0 column: a wall.
    run(s, "terrain.setLevel", { cells: rect(0, -8, 0, 7), level: 1 });
    refreshIslandNav(nav, s.getRoot(), content);
    expect(findPath(nav.grid, [-4, 0], [3, 0])).toBeNull();
    expect(reachable(nav.grid, [-4, 0], [0, 0])).toBe(false);
    // Ramp rising toward the west (-1,0) -> (0,0); on the east descent, (1,0) is a ramp rising to the west.
    run(s, "terrain.setRamp", { cell: [-1, 0], dir: RAMP_E });
    run(s, "terrain.setRamp", { cell: [1, 0], dir: RAMP_W });
    refreshIslandNav(nav, s.getRoot(), content);
    expect(findPath(nav.grid, [-4, 0], [3, 0])).not.toBeNull();
    run(s, "terrain.setLevel", { cells: [[-3, 3]], level: -1 });
    refreshIslandNav(nav, s.getRoot(), content);
    expect(walkableAt(nav.grid, -3, 3)).toBe(false);
  });
});
