import { footprintCells, objectFootprint, TERRAIN_STEP_U, terrainLevelAt, validatePlacement, type Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import type { Spatial } from "@minik/schema";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const t = (pos: [number, number, number], yaw = 0) => ({ pos, yaw, scale: [4, 4, 4] as [number, number, number] });
const check = (s: Store, ref: string, pos: [number, number, number], yaw = 0) => validatePlacement(s.getRoot(), content, { ref, transform: t(pos, yaw) });
const setLevel = (s: Store, cells: [number, number][], level: number) => s.dispatch({ type: "terrain.setLevel", payload: { cells, level } }, "debug");

describe("arazi + yerleştirme (gerçek içerik)", () => {
  it("arazi ayak izi hesabı yerleştirmeninkiyle birebir: her dekor x her izinli dönüş", () => {
    for (const id of content.withPrefix("deco")) {
      const sp = content.get<{ spatial: Spatial }>(id)!.spatial;
      for (let yaw = 0; yaw < 360; yaw += sp.rotation.step) {
        for (const [x, z] of [[0, 0], [8, 8], [5, -13], [-40, 23]] as const) {
          const a = footprintCells(sp, t([x, 0, z], yaw));
          const b = objectFootprint(sp, [x, 0, z], yaw)
            .map(([cx, cz]) => (cx + 32768) * 65536 + (cz + 32768))
            .sort((p, q) => p - q);
          expect(b, `${id}@${yaw}`).toEqual(a);
        }
      }
    }
  });

  it("yükseltilmiş zeminde y = seviye x 8 U; gömülü IN_TERRAIN, havada NO_CONTACT, ikisinde de yere indir", () => {
    const s = newGameStore(content);
    setLevel(s, [[0, 0]], 2);
    const y = 2 * TERRAIN_STEP_U;
    expect(check(s, "deco.prop.barrel_01", [8, y, 8]).status).toBe("VALID");
    const sunk = check(s, "deco.prop.barrel_01", [8, 0, 8]);
    expect(sunk.status).toBe("INTERSECTING");
    expect(sunk.reasons.map((r) => r.code)).toContain("IN_TERRAIN");
    expect(sunk.fixes.find((f) => f.kind === "dropToGround")?.transform.pos[1]).toBe(y);
    const high = check(s, "deco.prop.barrel_01", [8, 40, 8]);
    expect(high.status).toBe("FLOATING");
    expect(high.fixes[0]).toMatchObject({ kind: "dropToGround", transform: { pos: [8, y, 8] } });
  });

  it("engebeli zemin FLOATING GROUND_UNEVEN; düzle düzeltmesi geçerli ve tek toplu komutla uygulanır", () => {
    const s = newGameStore(content);
    fundStore(s);
    // Bank 2x1: (0, y, 8) konumunda (-1,0) ve (0,0) hücreleri.
    setLevel(s, [[0, 0]], 1);
    const v = check(s, "deco.seat.bench_01", [0, 0, 8]);
    expect(v.status).toBe("FLOATING");
    expect(v.reasons.map((r) => r.code)).toContain("GROUND_UNEVEN");
    const fix = v.fixes.find((f) => f.kind === "flatten");
    expect(fix).toBeDefined();
    expect(fix!.terrain!.level).toBe(0); // eşitlikte alçak
    const r = s.dispatch({
      type: "core.batch",
      payload: {
        commands: [
          { type: "terrain.flatten", payload: { cells: fix!.terrain!.cells, level: fix!.terrain!.level } },
          { type: "island.placeObject", payload: { ref: "deco.seat.bench_01", pos: fix!.transform.pos, yaw: 0 } },
        ],
      },
    });
    expect(r.ok).toBe(true);
    expect(terrainLevelAt(s.getRoot(), 0, 0)).toBe(0);
    expect(s.getRoot().islands[0]!.objects).toHaveLength(1);
    // Tek geri al adımı ikisini birden geri alır.
    s.dispatch({ type: "history.undo", payload: { stack: "island" } });
    expect(s.getRoot().islands[0]!.objects).toHaveLength(0);
    expect(terrainLevelAt(s.getRoot(), 0, 0)).toBe(1);
  });

  it("düzle çoğunluk seviyesine götürür; başka nesnenin altındaki hücre gerekiyorsa önerilmez", () => {
    const s = newGameStore(content);
    fundStore(s);
    setLevel(s, [[-1, 0], [0, 0]], 2);
    setLevel(s, [[1, 0]], 0);
    // Fıçı 1x1 hücre kesişiminde: 4 hücre (-1..0, -1..0) -> 2,2,0,0 -> eşitlikte alçak 0.
    const v = check(s, "deco.prop.barrel_01", [0, 0, 0]);
    expect(v.reasons.map((r) => r.code)).toContain("GROUND_UNEVEN");
    expect(v.fixes.find((f) => f.kind === "flatten")?.terrain?.level).toBe(0);
    // (0,0) hücresine (seviye 2) bir nesne koy: düzle onu değiştirmek zorunda -> öneri yok.
    expect(s.dispatch({ type: "island.placeObject", payload: { ref: "deco.prop.crate_01", pos: [8, 16, 8], yaw: 0 } }).ok).toBe(true);
    const v2 = check(s, "deco.prop.barrel_01", [0, 0, 0]);
    expect(v2.fixes.find((f) => f.kind === "flatten")).toBeUndefined();
  });

  it("su hücresinde zemin nesnesi WRONG_SURFACE; yerleşik nesnenin altı suya çevrilemez", () => {
    const s = newGameStore(content);
    fundStore(s);
    setLevel(s, [[2, 2]], -1);
    const v = check(s, "deco.prop.barrel_01", [40, 0, 40]);
    expect(v.status).toBe("FLOATING");
    expect(v.reasons.map((r) => r.code)).toContain("WRONG_SURFACE");
    expect(s.dispatch({ type: "island.placeObject", payload: { ref: "deco.prop.barrel_01", pos: [56, 0, 56], yaw: 0 } }).ok).toBe(true);
    const r = setLevel(s, [[3, 3]], -1);
    expect(r.ok === false && r.reasons).toEqual(["TERRAIN_WATER_UNDER_OBJECT"]);
    const up = s.dispatch({ type: "terrain.setLevel", payload: { cells: [[3, 3]], delta: 1 } }, "debug");
    expect(up.ok === false && up.reasons).toEqual(["TERRAIN_SPLITS_OBJECT"]);
  });

  it("QA botu: her dekor yükseltilmiş düz zeminde seviye yüksekliğinde geçerli", () => {
    const s = newGameStore(content);
    const cells: [number, number][] = [];
    for (let x = -4; x <= 3; x++) for (let z = -4; z <= 3; z++) cells.push([x, z]);
    setLevel(s, cells, 3);
    const failures: string[] = [];
    for (const id of content.withPrefix("deco")) {
      if (content.get<{ spatial: { placementRule: string } }>(id)!.spatial.placementRule === "water") continue; // su hücresine konur
      const v = check(s, id, [0, 3 * TERRAIN_STEP_U, 0]);
      if (!["VALID", "WARNING"].includes(v.status)) failures.push(`${id}: ${v.status} ${v.reasons.map((r) => r.code).join(",")}`);
    }
    expect(failures).toEqual([]);
  });
});
