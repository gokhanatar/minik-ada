import { describe, expect, it } from "vitest";
import { buildRecipe, checkMesh, hashMesh, RECIPE_ID_RE, runRecipe, validateRecipe, type Recipe } from "./index";

const mods = import.meta.glob<Recipe>("../../../assets/src/*.geo.ts", { eager: true, import: "default" });
const sources = import.meta.glob<string>("../../../assets/src/*.geo.ts", { eager: true, import: "default", query: "?raw" });

const entries = Object.entries(mods)
  .filter(([path]) => path.split("/").pop()!.startsWith("deco."))
  .map(([path, recipe]) => ({ path, recipe, file: path.split("/").pop()!.replace(/\.geo\.ts$/, ""), source: sources[path] ?? "" }))
  .sort((a, b) => a.file.localeCompare(b.file));

const EXPECTED = [
  // Hasat Şenliği (docs/28 §3.5): tezgah + 12 dükkân ürünü.
  "deco.event.applebasket_01",
  "deco.event.autumntree_01",
  "deco.event.cornsheaf_01",
  "deco.event.harvestcart_01",
  "deco.event.harvesttable_01",
  "deco.event.haybale_01",
  "deco.event.lanternpumpkin_01",
  "deco.event.leafpile_01",
  "deco.event.leafrug_01",
  "deco.event.mushroomstool_01",
  "deco.event.pumpkin_01",
  "deco.event.scarecrow_01",
  "deco.event.stall_01",
  "deco.fence.picket_01",
  "deco.light.lantern_01",
  "deco.light.street_lamp_01",
  "deco.nature.mushroom_01",
  "deco.nature.rock_01",
  "deco.nature.stump_01",
  "deco.plant.bush_01",
  "deco.plant.flower_01",
  "deco.plant.pine_tree_01",
  "deco.plant.pot_01",
  "deco.plant.round_tree_01",
  "deco.play.mailbox_01",
  "deco.prop.barrel_01",
  "deco.prop.crate_01",
  "deco.prop.umbrella_01",
  "deco.seat.bench_01",
  "deco.seat.chair_01",
  "deco.sign.signpost_01",
  "deco.table.table_01",
  "deco.water.well_01",
];

describe("dekor reçeteleri", () => {
  it("beklenen reçeteler bulunur, kimlik = dosya adı", () => {
    expect(entries.map((e) => e.file)).toEqual(EXPECTED);
    for (const e of entries) {
      expect(e.recipe.id).toBe(e.file);
      expect(RECIPE_ID_RE.test(e.recipe.id)).toBe(true);
    }
  });

  for (const e of entries) {
    describe(e.file, () => {
      it("stil doğrulayıcıdan geçer (varsayılan parametreler)", () => {
        const v = validateRecipe(e.recipe, { source: e.source });
        const errors = v.issues.filter((i) => i.level === "error");
        expect(errors).toEqual([]);
        expect(v.ok).toBe(true);
      });

      it("belirleyici: aynı girdi bayt-eşit", () => {
        for (const d of [0, 1, 2] as const) {
          const a = runRecipe(e.recipe, {}, d);
          const b = runRecipe(e.recipe, {}, d);
          expect(a.hash).toBe(b.hash);
          expect(Array.from(new Uint8Array(a.mesh.positions.buffer))).toEqual(Array.from(new Uint8Array(b.mesh.positions.buffer)));
          expect(Array.from(a.mesh.indices)).toEqual(Array.from(b.mesh.indices));
        }
        expect(buildRecipe(e.recipe).meta).toEqual(buildRecipe(e.recipe).meta);
      });

      it("parametre uçlarında sağlam mesh ve bütçe", () => {
        const specs = Object.entries(e.recipe.params);
        for (const pick of ["min", "max"] as const) {
          const params = Object.fromEntries(specs.map(([k, s]) => [k, s[pick]]));
          for (const d of [0, 1, 2] as const) {
            const r = runRecipe(e.recipe, params, d);
            expect(checkMesh(r.mesh, `${pick}/LOD${d}`)).toEqual([]);
          }
          const v = validateRecipe(e.recipe, { params });
          expect(v.issues.filter((i) => i.rule === "S09" || i.rule === "S10" || i.rule === "S01")).toEqual([]);
        }
      });

      it("LOD üçgenleri azalır", () => {
        const [t0, t1, t2] = ([0, 1, 2] as const).map((d) => runRecipe(e.recipe, {}, d).tris);
        expect(t1).toBeLessThan(t0!);
        expect(t2).toBeLessThanOrEqual(t1!);
      });

      it("türetilmiş meta tamsayı ve tutarlı", () => {
        const { meta } = buildRecipe(e.recipe);
        expect(meta.visualBounds.min[1]).toBe(0);
        expect(meta.collision.length).toBeGreaterThanOrEqual(1);
        expect(meta.collision.length).toBeLessThanOrEqual(4);
        for (const b of meta.collision) for (const v of [...b.min, ...b.max]) expect(Number.isInteger(v)).toBe(true);
        expect(meta.footprint.mask.length).toBe(meta.footprint.w * meta.footprint.d);
        for (const s of meta.sockets) for (const v of s.pos) expect(Number.isInteger(v)).toBe(true);
      });
    });
  }

  it("farklı reçeteler farklı mesh üretir", () => {
    const hashes = new Set(entries.map((e) => hashMesh(runRecipe(e.recipe).mesh)));
    expect(hashes.size).toBe(entries.length);
  });
});
