import { describe, expect, it } from "vitest";
import { buildRecipe, checkMesh, hashMesh, RECIPE_ID_RE, runRecipe, validateRecipe, type Recipe } from "./index";

const mods = import.meta.glob<Recipe>("../../../assets/src/*.geo.ts", { eager: true, import: "default" });
const sources = import.meta.glob<string>("../../../assets/src/*.geo.ts", { eager: true, import: "default", query: "?raw" });

const entries = Object.entries(mods)
  .filter(([path]) => path.split("/").pop()!.startsWith("deco."))
  .map(([path, recipe]) => ({ path, recipe, file: path.split("/").pop()!.replace(/\.geo\.ts$/, ""), source: sources[path] ?? "" }))
  .sort((a, b) => a.file.localeCompare(b.file));

// Harvest Festival (docs/28 §3.5) 13 + the İP-16 decor wave; the 1.0 catalog is 180 decor items + 13 that complete collections (docs/52 §3.1).
const EXPECTED = [
  "deco.bridge.rope_bridge_01",
  "deco.bridge.stone_bridge_01",
  "deco.bridge.wood_bridge_01",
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
  "deco.fence.adobe_wall_01",
  "deco.fence.bamboo_fence_01",
  "deco.fence.box_hedge_01",
  "deco.fence.brick_wall_01",
  "deco.fence.cross_fence_01",
  "deco.fence.flower_hedge_01",
  "deco.fence.garden_gate_01",
  "deco.fence.iron_fence_01",
  "deco.fence.iron_gate_01",
  "deco.fence.picket_01",
  "deco.fence.riverstone_wall_01",
  "deco.fence.rope_fence_01",
  "deco.fence.stone_wall_01",
  "deco.fence.wattle_fence_01",
  "deco.light.bamboo_torch_01",
  "deco.light.campfire_ring_01",
  "deco.light.candle_cluster_01",
  "deco.light.garden_stone_lamp_01",
  "deco.light.hanging_lantern_post_01",
  "deco.light.hook_paper_lantern_01",
  "deco.light.lantern_01",
  "deco.light.mushroom_ground_lamp_01",
  "deco.light.oil_lamp_01",
  "deco.light.paper_lantern_01",
  "deco.light.ship_lantern_01",
  "deco.light.street_lamp_01",
  "deco.light.string_lights_01",
  "deco.light.twin_street_lamp_01",
  "deco.nature.crystal_rock_01",
  "deco.nature.driftwood_01",
  "deco.nature.fallen_log_01",
  "deco.nature.flat_boulder_01",
  "deco.nature.gravel_pile_01",
  "deco.nature.mossy_rock_01",
  "deco.nature.mushroom_01",
  "deco.nature.mushroom_cluster_01",
  "deco.nature.rock_01",
  "deco.nature.seashell_pile_01",
  "deco.nature.starfish_mound_01",
  "deco.nature.stump_01",
  "deco.path.brick_path_01",
  "deco.path.clover_tile_01",
  "deco.path.deck_tile_01",
  "deco.path.dock_path_01",
  "deco.path.floral_tile_01",
  "deco.path.gravel_path_01",
  "deco.path.honeycomb_tile_01",
  "deco.path.marble_path_01",
  "deco.path.pattern_tile_01",
  "deco.path.plank_path_01",
  "deco.path.sand_path_01",
  "deco.path.star_tile_01",
  "deco.path.stepstone_path_01",
  "deco.path.stone_path_01",
  "deco.plant.apple_tree_01",
  "deco.plant.berry_bush_01",
  "deco.plant.birch_tree_01",
  "deco.plant.bluebell_bed_01",
  "deco.plant.box_bush_01",
  "deco.plant.bush_01",
  "deco.plant.cactus_pot_01",
  "deco.plant.cherry_tree_01",
  "deco.plant.clay_planter_01",
  "deco.plant.daisy_bed_01",
  "deco.plant.fern_bush_01",
  "deco.plant.flower_01",
  "deco.plant.herb_crate_01",
  "deco.plant.hibiscus_bed_01",
  "deco.plant.hyacinth_bed_01",
  "deco.plant.hydrangea_bed_01",
  "deco.plant.lavender_bush_01",
  "deco.plant.lemon_tree_01",
  "deco.plant.oak_tree_01",
  "deco.plant.palm_tree_01",
  "deco.plant.papyrus_bush_01",
  "deco.plant.pine_tree_01",
  "deco.plant.poppy_bed_01",
  "deco.plant.pot_01",
  "deco.plant.rose_bush_01",
  "deco.plant.round_tree_01",
  "deco.plant.spruce_tree_01",
  "deco.plant.sunflower_bed_01",
  "deco.plant.topiary_bush_01",
  "deco.plant.tulip_bed_01",
  "deco.plant.wildflower_bed_01",
  "deco.plant.willow_tree_01",
  "deco.plant.wood_planter_01",
  "deco.play.balance_beam_01",
  "deco.play.basket_hoop_01",
  "deco.play.bird_feeder_01",
  "deco.play.kite_pole_01",
  "deco.play.mailbox_01",
  "deco.play.music_box_01",
  "deco.play.sandbox_01",
  "deco.play.seesaw_01",
  "deco.play.soccer_goal_01",
  "deco.play.swing_frame_01",
  "deco.play.telescope_01",
  "deco.play.wind_chime_01",
  "deco.prop.barrel_01",
  "deco.prop.book_stack_01",
  "deco.prop.crate_01",
  "deco.prop.flower_cart_01",
  "deco.prop.lifebuoy_post_01",
  "deco.prop.sand_bucket_01",
  "deco.prop.sand_castle_01",
  "deco.prop.snow_sled_01",
  "deco.prop.tea_kettle_01",
  "deco.prop.teddy_bear_01",
  "deco.prop.toy_ball_01",
  "deco.prop.umbrella_01",
  "deco.prop.watering_can_01",
  "deco.prop.wicker_basket_01",
  "deco.rug.check_rug_01",
  "deco.rug.diamond_rug_01",
  "deco.rug.dot_rug_01",
  "deco.rug.flower_rug_01",
  "deco.rug.fringe_kilim_01",
  "deco.rug.geo_kilim_01",
  "deco.rug.oval_mat_01",
  "deco.rug.patchwork_rug_01",
  "deco.rug.picnic_cloth_01",
  "deco.rug.round_braid_rug_01",
  "deco.rug.stripe_rug_01",
  "deco.rug.target_rug_01",
  "deco.seat.bar_stool_01",
  "deco.seat.beanbag_pouf_01",
  "deco.seat.bench_01",
  "deco.seat.cafe_chair_01",
  "deco.seat.chair_01",
  "deco.seat.deck_lounger_01",
  "deco.seat.floor_cushion_01",
  "deco.seat.garden_swing_seat_01",
  "deco.seat.high_back_chair_01",
  "deco.seat.knit_pouf_01",
  "deco.seat.log_bench_01",
  "deco.seat.long_picnic_bench_01",
  "deco.seat.loveseat_01",
  "deco.seat.park_bench_iron_01",
  "deco.seat.round_stool_01",
  "deco.seat.stone_bench_01",
  "deco.seat.tropical_hammock_01",
  "deco.seat.wicker_armchair_01",
  "deco.sign.chalk_board_01",
  "deco.sign.entry_arch_01",
  "deco.sign.flag_pole_01",
  "deco.sign.flower_arch_01",
  "deco.sign.name_board_01",
  "deco.sign.pennant_pole_01",
  "deco.sign.shop_sign_01",
  "deco.sign.signpost_01",
  "deco.sign.windsock_pole_01",
  "deco.statue.bunny_statue_01",
  "deco.statue.owl_statue_01",
  "deco.statue.snowman_statue_01",
  "deco.statue.whale_statue_01",
  "deco.table.barrel_side_table_01",
  "deco.table.cafe_round_table_01",
  "deco.table.dining_table_01",
  "deco.table.garden_shelf_01",
  "deco.table.kitchen_counter_01",
  "deco.table.lemonade_stand_01",
  "deco.table.log_table_01",
  "deco.table.low_coffee_table_01",
  "deco.table.open_bookshelf_01",
  "deco.table.picnic_long_table_01",
  "deco.table.round_side_table_01",
  "deco.table.table_01",
  "deco.table.work_bench_01",
  "deco.table.writing_desk_01",
  "deco.water.bird_bath_01",
  "deco.water.stone_fountain_01",
  "deco.water.tap_fountain_01",
  "deco.water.water_lily_01",
  "deco.water.water_reed_01",
  "deco.water.water_stone_01",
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
