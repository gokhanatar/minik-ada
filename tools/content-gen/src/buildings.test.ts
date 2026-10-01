import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Building } from "@minik/schema";
import { buildRecipe, checkMesh, hashMesh, runRecipe, validateRecipe, voxelize, type Recipe, type VoxelGrid } from "@minik/geo";
import {
  applyBuildingGeo,
  ASSETS_DIR,
  bareMesh,
  BUILDING_IDS,
  collisionWithoutYard,
  deriveLevel,
  iou,
  loadBuildingRecipes,
  LOTS,
  MAX_INTERACTION_POINTS,
  SILHOUETTE_PAIRS,
  SILHOUETTES,
  silhouette,
  type BuildingId,
} from "./bld-lib";

const recipes = await loadBuildingRecipes();
const T = 120_000;

/** docs/35 §3.5: L1 tavanı 3.0 m, L5 tavanı 7.0 m. */
const L1_MAX_U = 48;
const LMAX_U = 112;
/** docs/10 §6: bina LOD1 <= 1.200 üçgen. */
const LOD1_MAX = 1200;
/** docs/35 S20 ön görünüş IoU tavanı; docs/48 V-B03 4 yönlü asgari fark (%12). */
const FRONT_IOU_MAX = 0.8;
const MIN_DIFF = 0.12;

const keyed = (r: Recipe) => new Map(SILHOUETTES.map((s) => [s.key, runRecipe(r, { stage: s.stage, spec: s.spec }, 0)]));

function occupied(g: VoxelGrid, x: number, y: number, z: number): number {
  const ix = Math.floor((x - g.origin[0]) / g.size), iy = Math.floor((y - g.origin[1]) / g.size), iz = Math.floor((z - g.origin[2]) / g.size);
  if (ix < 0 || iy < 0 || iz < 0 || ix >= g.n[0] || iy >= g.n[1] || iz >= g.n[2]) return 0;
  return g.occ[ix + g.n[0] * (iy + g.n[1] * iz)]!;
}

describe("bina reçeteleri", () => {
  it("16 bina reçetesi var; kimlik = dosya adı", () => {
    expect([...recipes.keys()].sort()).toEqual([...BUILDING_IDS].sort());
    for (const [id, r] of recipes) {
      expect(r.sizeClass).toBe("building");
      expect(r.interactive).toBe(true);
      expect(Object.keys(r.params).sort()).toEqual(["spec", "stage", "yard"]);
      expect(id).toBe(r.id);
    }
  });

  for (const [id, recipe] of recipes) {
    const lot = LOTS[id as BuildingId];
    const source = readFileSync(join(ASSETS_DIR, `${id}.geo.ts`), "utf8");
    describe(id, () => {
      it(
        "her seviye ve uzmanlık stil doğrulayıcıdan geçer; bütçe ve LOD",
        () => {
          const combos = [...SILHOUETTES.map((s) => [s.stage, s.spec] as const), [4, 0] as const, [5, 0] as const];
          for (const [stage, spec] of combos) {
            const v = validateRecipe(recipe, { params: { stage, spec }, source });
            const errors = v.issues.filter((i) => i.level === "error").map((i) => `L${stage}/${spec} ${i.rule} ${i.message} ${i.found ?? ""}`);
            expect(errors).toEqual([]);
            const [t0, t1, t2] = v.lods.map((l) => l.tris) as [number, number, number];
            expect(t0).toBeLessThanOrEqual(6000);
            expect(t1).toBeLessThan(t0);
            expect(t1).toBeLessThanOrEqual(LOD1_MAX);
            expect(t2).toBeLessThanOrEqual(t1);
            for (const l of v.lods) expect(checkMesh(l.mesh, `L${stage}/${spec}/LOD${l.detail}`)).toEqual([]);
          }
        },
        T,
      );

      it(
        "yükseklik tavanları ve arsa sınırı; ayak izi = arsa, seviyeyle küçülmez",
        () => {
          let prevCells = 0;
          for (const s of SILHOUETTES) {
            const { meta } = buildRecipe(recipe, { stage: s.stage, spec: s.spec });
            const vb = meta.visualBounds;
            if (s.stage === 1) expect(meta.height).toBeLessThanOrEqual(L1_MAX_U);
            expect(meta.height).toBeLessThanOrEqual(LMAX_U);
            expect(vb.min[0]).toBeGreaterThanOrEqual(-lot.w * 8);
            expect(vb.max[0]).toBeLessThanOrEqual(lot.w * 8);
            expect(vb.min[2]).toBeGreaterThanOrEqual(-lot.d * 8);
            expect(vb.max[2]).toBeLessThanOrEqual(lot.d * 8);
            expect([meta.footprint.w, meta.footprint.d]).toEqual([lot.w, lot.d]);
            expect(meta.footprint.full).toBe(true);
            // binanın kendi (döşemesiz) izi arsada kalır ve seviyeyle küçülmez (V-B06)
            if (s.spec !== 2) {
              const boxes = collisionWithoutYard(recipe, { stage: s.stage, spec: s.spec });
              let cells = 0;
              for (let cz = 0; cz < lot.d; cz++) {
                for (let cx = 0; cx < lot.w; cx++) {
                  const x0 = -lot.w * 8 + cx * 16, z0 = -lot.d * 8 + cz * 16;
                  if (boxes.some((b) => b.min[0] < x0 + 16 && b.max[0] > x0 && b.min[2] < z0 + 16 && b.max[2] > z0)) cells++;
                }
              }
              expect(cells).toBeGreaterThanOrEqual(prevCells);
              prevCells = cells;
            }
          }
        },
        T,
      );

      it(
        "kapı işareti ön ayak izi kenarında, dışa bakar; tüm seviyelerde aynı",
        () => {
          const expected = [(-lot.w / 2 + lot.door + 0.5) * 16, 0, lot.d * 8];
          for (const s of SILHOUETTES) {
            const { meta } = buildRecipe(recipe, { stage: s.stage, spec: s.spec });
            const doors = meta.marks.filter((k) => k.kind === "interaction" && k.id === "door");
            expect(doors.length).toBe(1);
            expect([...doors[0]!.pos]).toEqual(expected);
            expect(Number(doors[0]!.data?.["yaw"])).toBe(0);
            // kapı önü hücresine (arsa dışı) hiçbir parça taşmaz
            expect(meta.visualBounds.max[2]).toBeLessThanOrEqual(lot.d * 8);
          }
        },
        T,
      );

      it(
        "etkileşim noktaları: arsa içinde, önü boş, sayı seviyeyle azalmaz",
        () => {
          let prev = 0;
          for (const s of SILHOUETTES) {
            const { meta } = buildRecipe(recipe, { stage: s.stage, spec: s.spec });
            const pts = meta.marks.filter((k) => k.kind === "interaction" && k.id !== "door");
            expect(pts.length).toBeGreaterThanOrEqual(1);
            expect(pts.length).toBeLessThanOrEqual(MAX_INTERACTION_POINTS);
            expect(new Set(pts.map((k) => k.id)).size).toBe(pts.length);
            // oturma: noktanın baktığı yönde 0.5 m önü boş (oraya gelinir). Diğerleri: karakter noktada
            // durup baktığı yöne döner; durduğu yer ve 0.5 m arkası ya da bir yanı boş. Yükseklik: +0.5 m.
            const grid = voxelize(bareMesh(recipe, { stage: s.stage, spec: s.spec }));
            const column = (x: number, y0: number, z: number) => {
              let n = 0;
              for (let y = y0 + 1; y <= y0 + 8; y += 1) n += occupied(grid, x, y, z);
              return n;
            };
            for (const k of pts) {
              expect(Math.abs(k.pos[0]), `${s.key} ${k.id} x`).toBeLessThanOrEqual(lot.w * 8);
              expect(Math.abs(k.pos[2]), `${s.key} ${k.id} z`).toBeLessThanOrEqual(lot.d * 8);
              const yaw = (Number(k.data?.["yaw"] ?? 0) * Math.PI) / 180;
              const fx = Math.sin(yaw) * 8, fz = Math.cos(yaw) * 8;
              if (k.data?.["kind"] === "sit") {
                expect(column(k.pos[0] + fx, k.pos[1], k.pos[2] + fz), `${s.key} ${k.id} oturağın önü dolu`).toBe(0);
              } else {
                expect(column(k.pos[0], k.pos[1], k.pos[2]), `${s.key} ${k.id} durma yeri dolu`).toBe(0);
                const sides = [column(k.pos[0] - fx, k.pos[1], k.pos[2] - fz), column(k.pos[0] + fz, k.pos[1], k.pos[2] - fx), column(k.pos[0] - fz, k.pos[1], k.pos[2] + fx)];
                expect(Math.min(...sides), `${s.key} ${k.id} arkadan ya da yandan yaklaşılamıyor`).toBe(0);
              }
            }
            if (s.spec !== 2) {
              expect(pts.length, `${s.key} nokta sayısı`).toBeGreaterThanOrEqual(prev);
              prev = pts.length;
            }
          }
        },
        T,
      );

      it(
        "seviye silüetleri farklı (ön IoU <= 0.80, 4 yönlü fark >= %12, kutu / hacim / üçgen)",
        () => {
          const built = keyed(recipe);
          const vol = new Map([...built].map(([k, b]) => [k, voxelize(b.mesh).occ.reduce((a, x) => a + x, 0)]));
          for (const [a, b] of SILHOUETTE_PAIRS) {
            const ma = built.get(a)!.mesh, mb = built.get(b)!.mesh;
            const front = iou(silhouette(ma, "front"), silhouette(mb, "front"));
            const side = iou(silhouette(ma, "side"), silhouette(mb, "side"));
            expect(front, `${a} -> ${b} ön IoU`).toBeLessThanOrEqual(FRONT_IOU_MAX);
            expect(1 - (front + side) / 2, `${a} -> ${b} 4 yönlü fark`).toBeGreaterThanOrEqual(MIN_DIFF);
            expect(built.get(a)!.tris).not.toBe(built.get(b)!.tris);
            expect(vol.get(b)!, `${a} -> ${b} hacim`).toBeGreaterThan(vol.get(a)!);
          }
          // L4 ve L5'te iki uzmanlık birbirinden ayırt edilir
          for (const [a, b] of [["L4-A", "L4-B"], ["L5-A", "L5-B"]] as const) {
            const ma = built.get(a)!.mesh, mb = built.get(b)!.mesh;
            expect(hashMesh(ma)).not.toBe(hashMesh(mb));
            const front = iou(silhouette(ma, "front"), silhouette(mb, "front"));
            const side = iou(silhouette(ma, "side"), silhouette(mb, "side"));
            expect(Math.min(front, side), `${a} / ${b} uzmanlık farkı`).toBeLessThanOrEqual(0.92);
          }
        },
        T,
      );

      it("belirleyici", () => {
        for (const d of [0, 1, 2] as const) expect(runRecipe(recipe, { stage: 5, spec: 2 }, d).hash).toBe(runRecipe(recipe, { stage: 5, spec: 2 }, d).hash);
      });

      it(
        "üreteç: seviye geo ve spatial şemadan geçer, diğer alanlar korunur",
        () => {
          const def = {
            id: id,
            ver: 1,
            since: "1.0.0",
            pack: "core",
            tags: ["building"],
            nameKey: `bld.${id}.name`,
            origin: "base",
            domain: id.split(".")[1],
            role: "test",
            maxCount: 1,
            levels: [1, 2, 3, 4, 5].map((level) => ({
              level,
              geo: { recipe: "eski" },
              spatial: { placementRule: lot.shore ? "water" : "ground", layer: 2 },
              cost: { currencies: [{ id: "cur.soft.coin_01", n: 100 * level }] },
              unlocks: [{ kind: "action", key: `test_${level}` }],
              cpValue: level,
            })),
          };
          const out = applyBuildingGeo(def, recipe);
          expect(out.updated).toEqual([1, 2, 3, 4, 5]);
          const parsed = Building.safeParse(out.def);
          expect(parsed.success, JSON.stringify(parsed.error?.issues.slice(0, 3))).toBe(true);
          const levels = out.def["levels"] as Array<Record<string, unknown>>;
          levels.forEach((l, i) => {
            expect(l["geo"]).toEqual({ recipe: id, params: { stage: i + 1 } });
            expect(l["cost"]).toEqual(def.levels[i]!.cost);
            expect(l["unlocks"]).toEqual(def.levels[i]!.unlocks);
            const sp = l["spatial"] as { door: { pos: number[] }; footprint: { w: number; d: number } };
            expect(sp.footprint).toMatchObject({ w: lot.w, d: lot.d });
            expect(sp.door.pos[2]).toBe(lot.d * 8);
          });
          expect(deriveLevel(recipe, 3)).toEqual(deriveLevel(recipe, 3));
        },
        T,
      );
    });
  }
});
