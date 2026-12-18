import type { DecorSpec } from "./types";

const path = (family: string, input: string, material: DecorSpec["material"], tr: string, trRecipe: string, theme?: DecorSpec["theme"]): DecorSpec => ({
  category: "path",
  overlap: "flat",
  material,
  step: 90,
  inputs: [[input, 1]],
  linear: "path",
  family,
  layer: 0,
  tr,
  trRecipe,
  ...(theme ? { theme } : {}),
});

const tile = (inputs: Array<[string, number]>, material: DecorSpec["material"], tr: string, trRecipe: string, theme?: DecorSpec["theme"]): DecorSpec => ({
  category: "path",
  overlap: "flat",
  material,
  step: 90,
  inputs,
  line: 16,
  layer: 0,
  tr,
  trRecipe,
  ...(theme ? { theme } : {}),
});

const edge = (linear: "fence" | "wall", family: string, input: string, material: DecorSpec["material"], tr: string, trRecipe: string, theme?: DecorSpec["theme"]): DecorSpec => ({
  category: "fence",
  overlap: "linear",
  material,
  step: 90,
  inputs: [[input, 1]],
  linear,
  family,
  tr,
  trRecipe,
  ...(theme ? { theme } : {}),
});

const bridge = (family: string, inputs: Array<[string, number]>, material: DecorSpec["material"], tr: string, trRecipe: string, theme?: DecorSpec["theme"]): DecorSpec => ({
  category: "bridge",
  overlap: "linear",
  material,
  step: 90,
  inputs,
  family,
  placement: "water",
  tr,
  trRecipe,
  ...(theme ? { theme } : {}),
});

export const DECOR: Record<string, DecorSpec> = {
  // path families (cell drawing)
  "deco.path.stone_path_01": path("path_stone", "res.raw.stone_01", "stone", "Taş yol", "Taş yol tarifi"),
  "deco.path.plank_path_01": path("path_plank", "res.raw.wood_01", "wood", "Tahta yol", "Tahta yol tarifi"),
  "deco.path.gravel_path_01": path("path_gravel", "res.raw.stone_01", "stone", "Çakıl yol", "Çakıl yol tarifi"),
  "deco.path.brick_path_01": path("path_brick", "res.proc.brick_01", "stone", "Tuğla yol", "Tuğla yol tarifi"),
  "deco.path.marble_path_01": path("path_marble", "res.raw.stone_01", "stone", "Mermer yol", "Mermer yol tarifi"),
  "deco.path.sand_path_01": path("path_sand", "res.raw.stone_01", "stone", "Kum yol", "Kum yol tarifi", ["tropical"]),
  "deco.path.stepstone_path_01": path("path_stepstone", "res.raw.stone_01", "stone", "Basamak taşı", "Basamak taşı tarifi", ["forest"]),
  "deco.path.dock_path_01": path("path_dock", "res.raw.wood_01", "wood", "İskele tahtası", "İskele tarifi", ["tropical"]),
  // single tiles
  "deco.path.pattern_tile_01": tile([["res.raw.clay_01", 2]], "clay", "Desenli karo", "Desenli karo tarifi"),
  "deco.path.clover_tile_01": tile([["res.raw.clay_01", 2]], "clay", "Yonca karo", "Yonca karo tarifi", ["forest"]),
  "deco.path.honeycomb_tile_01": tile([["res.raw.clay_01", 3]], "clay", "Petek karo", "Petek karo tarifi"),
  "deco.path.deck_tile_01": tile([["res.raw.wood_01", 3]], "wood", "Güverte karesi", "Güverte tarifi", ["tropical"]),
  "deco.path.floral_tile_01": tile([["res.raw.clay_01", 3]], "clay", "Çiçekli karo", "Çiçekli karo tarifi"),
  "deco.path.star_tile_01": tile([["res.raw.stone_01", 2]], "stone", "Yıldız taş", "Yıldız taş tarifi"),
  // fences (edge drawing)
  "deco.fence.bamboo_fence_01": edge("fence", "fence_bamboo", "res.raw.wood_01", "wood", "Bambu çit", "Bambu çit tarifi", ["tropical"]),
  "deco.fence.wattle_fence_01": edge("fence", "fence_wattle", "res.raw.wood_01", "wood", "Örgü dal çit", "Örgü çit tarifi", ["forest"]),
  "deco.fence.cross_fence_01": edge("fence", "fence_cross", "res.raw.wood_01", "wood", "Çapraz çit", "Çapraz çit tarifi"),
  "deco.fence.iron_fence_01": edge("fence", "fence_iron", "res.raw.metal_01", "metal", "Ferforje çit", "Ferforje çit tarifi"),
  "deco.fence.rope_fence_01": edge("fence", "fence_rope", "res.raw.fiber_01", "wood", "İpli sahil çiti", "İpli çit tarifi", ["tropical"]),
  // low walls (edge drawing)
  "deco.fence.stone_wall_01": edge("wall", "wall_stone", "res.raw.stone_01", "stone", "Taş duvar", "Taş duvar tarifi"),
  "deco.fence.brick_wall_01": edge("wall", "wall_brick", "res.proc.brick_01", "stone", "Tuğla duvar", "Tuğla duvar tarifi"),
  "deco.fence.adobe_wall_01": edge("wall", "wall_adobe", "res.raw.clay_01", "clay", "Kerpiç duvar", "Kerpiç duvar tarifi"),
  "deco.fence.riverstone_wall_01": edge("wall", "wall_riverstone", "res.raw.stone_01", "stone", "Dere taşı duvar", "Dere taşı tarifi", ["forest"]),
  // hedges (cell drawing)
  "deco.fence.box_hedge_01": {
    category: "fence", overlap: "linear", material: "plant", step: 90, inputs: [["res.raw.fiber_01", 1]],
    linear: "hedge", family: "hedge_box", tr: "Kutu çalı çit", trRecipe: "Kutu çalı tarifi",
  },
  "deco.fence.flower_hedge_01": {
    category: "fence", overlap: "linear", material: "plant", step: 90, inputs: [["res.raw.fiber_01", 1]],
    linear: "hedge", family: "hedge_flower", tr: "Çiçekli çalı çit", trRecipe: "Çiçekli çalı tarifi",
  },
  // garden gates (single, on top of a fence)
  "deco.fence.garden_gate_01": {
    category: "fence", overlap: "linear", material: "wood", step: 90, inputs: [["res.raw.wood_01", 5]],
    line: 16, family: "fence_picket", tr: "Bahçe kapısı", trRecipe: "Bahçe kapısı tarifi",
  },
  "deco.fence.iron_gate_01": {
    category: "fence", overlap: "linear", material: "metal", step: 90, inputs: [["res.raw.metal_01", 4]],
    line: 16, family: "fence_iron", tr: "Kemerli demir kapı", trRecipe: "Demir kapı tarifi",
  },
  // fountains
  "deco.water.stone_fountain_01": {
    category: "water", overlap: "solid", material: "stone", step: 90, inputs: [["res.raw.stone_01", 10]],
    tr: "Taş çeşme", trRecipe: "Taş çeşme tarifi",
  },
  "deco.water.tap_fountain_01": {
    category: "water", overlap: "solid", material: "stone", step: 90, inputs: [["res.raw.stone_01", 3], ["res.raw.metal_01", 1]],
    tr: "Musluk çeşmesi", trRecipe: "Musluk çeşme tarifi",
  },
  "deco.water.bird_bath_01": {
    category: "water", overlap: "solid", material: "stone", step: 90, inputs: [["res.raw.stone_01", 3]],
    tr: "Kuş banyosu", trRecipe: "Kuş banyosu tarifi",
  },
  // bridges (cell-typed, straight only)
  "deco.bridge.wood_bridge_01": bridge("bridge_wood", [["res.raw.wood_01", 3]], "wood", "Ahşap köprü", "Ahşap köprü tarifi"),
  "deco.bridge.stone_bridge_01": bridge("bridge_stone", [["res.raw.stone_01", 3]], "stone", "Taş kemer köprü", "Kemer köprü tarifi"),
  "deco.bridge.rope_bridge_01": bridge("bridge_rope", [["res.raw.wood_01", 2], ["res.raw.fiber_01", 1]], "wood", "İp asma köprü", "Asma köprü tarifi", ["tropical"]),
  // water ornaments
  "deco.water.water_lily_01": {
    category: "water", overlap: "small", material: "plant", step: 90, inputs: [["res.raw.fiber_01", 2]],
    placement: "water", scale: "LIMITED", tr: "Nilüfer yaprağı", trRecipe: "Nilüfer tarifi", theme: ["tropical"],
  },
  "deco.water.water_reed_01": {
    category: "water", overlap: "plant", material: "plant", step: 90, inputs: [["res.raw.fiber_01", 2]],
    placement: "water", scale: "LIMITED", tr: "Saz öbeği", trRecipe: "Saz öbeği tarifi", theme: ["forest"],
  },
  "deco.water.water_stone_01": {
    category: "water", overlap: "deco", material: "stone", step: 90, inputs: [["res.raw.stone_01", 2]],
    placement: "water", scale: "LIMITED", tr: "Su taşı", trRecipe: "Su taşı tarifi",
  },
};
