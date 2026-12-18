import type { DecorSpec } from "./types";

const W = "res.raw.wood_01";
const S = "res.raw.stone_01";
const F = "res.raw.fiber_01";
const C = "res.raw.clay_01";
const K = "res.raw.crystal_01";

export const DECOR: Record<string, DecorSpec> = {
  // trees
  "deco.plant.oak_tree_01": { category: "plant", overlap: "plant", material: "plant", step: 15, inputs: [[W, 6], [F, 4]], tr: "Meşe ağacı", trRecipe: "Meşe tarifi" },
  "deco.plant.willow_tree_01": { category: "plant", overlap: "plant", material: "plant", step: 15, inputs: [[W, 2], [F, 2]], tr: "Söğüt ağacı", trRecipe: "Söğüt tarifi" },
  "deco.plant.palm_tree_01": { category: "plant", overlap: "plant", material: "plant", step: 15, inputs: [[W, 2], [F, 2]], theme: ["tropical"], tr: "Palmiye", trRecipe: "Palmiye tarifi" },
  "deco.plant.birch_tree_01": { category: "plant", overlap: "plant", material: "plant", step: 15, inputs: [[W, 2], [F, 1]], tr: "Huş ağacı", trRecipe: "Huş tarifi" },
  "deco.plant.cherry_tree_01": { category: "plant", overlap: "plant", material: "plant", step: 15, inputs: [[W, 2], [F, 2]], tr: "Çiçekli kiraz", trRecipe: "Kiraz tarifi" },
  "deco.plant.apple_tree_01": { category: "plant", overlap: "plant", material: "plant", step: 15, inputs: [[W, 2], [F, 2]], tr: "Elma ağacı", trRecipe: "Elma ağacı tarifi" },
  "deco.plant.spruce_tree_01": { category: "plant", overlap: "plant", material: "plant", step: 15, inputs: [[W, 2], [F, 1]], theme: ["forest"], tr: "Ladin", trRecipe: "Ladin tarifi" },
  "deco.plant.lemon_tree_01": { category: "plant", overlap: "plant", material: "plant", step: 15, inputs: [[W, 2], [F, 1]], theme: ["tropical"], tr: "Limon ağacı", trRecipe: "Limon ağacı tarifi" },
  // shrubs
  "deco.plant.topiary_bush_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 2], [W, 1]], tr: "Top çalı", trRecipe: "Top çalı tarifi" },
  "deco.plant.box_bush_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 3]], tr: "Kutu çalı", trRecipe: "Kutu çalı tarifi" },
  "deco.plant.rose_bush_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 3]], tr: "Gül çalısı", trRecipe: "Gül çalısı tarifi" },
  "deco.plant.fern_bush_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 2]], theme: ["forest"], tr: "Eğrelti otu", trRecipe: "Eğrelti tarifi" },
  "deco.plant.papyrus_bush_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 3]], theme: ["tropical"], tr: "Papirüs", trRecipe: "Papirüs tarifi" },
  "deco.plant.lavender_bush_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 3]], tr: "Lavanta çalısı", trRecipe: "Lavanta tarifi" },
  "deco.plant.berry_bush_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 3]], tr: "Meyveli çalı", trRecipe: "Meyveli çalı tarifi" },
  // flower clumps
  "deco.plant.tulip_bed_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 2]], tr: "Lale öbeği", trRecipe: "Lale tarifi" },
  "deco.plant.daisy_bed_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 2]], tr: "Papatya öbeği", trRecipe: "Papatya tarifi" },
  "deco.plant.sunflower_bed_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 3]], tr: "Ayçiçeği öbeği", trRecipe: "Ayçiçeği tarifi" },
  "deco.plant.poppy_bed_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 2]], tr: "Gelincik öbeği", trRecipe: "Gelincik tarifi" },
  "deco.plant.hyacinth_bed_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 2]], tr: "Sümbül öbeği", trRecipe: "Sümbül tarifi" },
  "deco.plant.hydrangea_bed_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 3]], tr: "Ortanca", trRecipe: "Ortanca tarifi" },
  "deco.plant.wildflower_bed_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 2]], tr: "Kır çiçekleri", trRecipe: "Kır çiçeği tarifi" },
  "deco.plant.hibiscus_bed_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 3]], theme: ["tropical"], tr: "Hibiskus", trRecipe: "Hibiskus tarifi" },
  "deco.plant.bluebell_bed_01": { category: "plant", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 2]], theme: ["forest"], tr: "Çan çiçeği öbeği", trRecipe: "Çan çiçeği tarifi" },
  // pots and planting
  "deco.plant.clay_planter_01": { category: "plant", line: 16, overlap: "plant", material: "clay", step: 15, inputs: [[C, 3], [F, 1]], tr: "Büyük kil saksı", trRecipe: "Kil saksı tarifi" },
  "deco.plant.wood_planter_01": { category: "plant", line: 16, overlap: "plant", material: "wood", step: 15, inputs: [[W, 2], [F, 2]], tr: "Ahşap ekim kutusu", trRecipe: "Ekim kutusu tarifi" },
  "deco.plant.cactus_pot_01": { category: "plant", line: 16, overlap: "plant", material: "clay", step: 15, inputs: [[C, 2], [F, 1]], theme: ["tropical"], tr: "Kaktüs saksısı", trRecipe: "Kaktüs tarifi" },
  "deco.plant.herb_crate_01": { category: "plant", overlap: "plant", material: "wood", step: 15, inputs: [[W, 2], [F, 2]], tr: "Sebze sandığı", trRecipe: "Sebze sandığı tarifi" },
  // nature
  "deco.nature.flat_boulder_01": { category: "nature", overlap: "solid", material: "stone", step: 15, inputs: [[S, 8]], tr: "Yassı kaya", trRecipe: "Yassı kaya tarifi" },
  "deco.nature.gravel_pile_01": { category: "nature", line: 16, overlap: "deco", material: "stone", step: 15, inputs: [[S, 2]], tr: "Çakıl öbeği", trRecipe: "Çakıl tarifi" },
  "deco.nature.mossy_rock_01": { category: "nature", overlap: "deco", material: "stone", step: 15, inputs: [[S, 2], [F, 1]], theme: ["forest"], tr: "Yosunlu kaya", trRecipe: "Yosunlu kaya tarifi" },
  "deco.nature.crystal_rock_01": { category: "nature", overlap: "deco", material: "stone", step: 15, inputs: [[S, 2], [K, 1]], tr: "Kristal kaya", trRecipe: "Kristal kaya tarifi" },
  "deco.nature.fallen_log_01": { category: "nature", overlap: "deco", material: "wood", step: 15, inputs: [[W, 3]], theme: ["forest"], tr: "Devrik kütük", trRecipe: "Devrik kütük tarifi" },
  "deco.nature.driftwood_01": { category: "nature", overlap: "deco", material: "wood", step: 15, inputs: [[W, 2]], theme: ["tropical"], tr: "Sahil odunu", trRecipe: "Sahil odunu tarifi" },
  "deco.nature.mushroom_cluster_01": { category: "nature", line: 16, overlap: "plant", material: "plant", step: 15, inputs: [[F, 2]], theme: ["forest"], tr: "Mantar öbeği", trRecipe: "Mantar öbeği tarifi" },
  "deco.nature.seashell_pile_01": { category: "nature", overlap: "deco", material: "stone", step: 15, inputs: [[S, 2]], theme: ["tropical"], tr: "Deniz kabukları", trRecipe: "Deniz kabuğu tarifi" },
  "deco.nature.starfish_mound_01": { category: "nature", overlap: "deco", material: "stone", step: 15, inputs: [[S, 2], [F, 1]], theme: ["tropical"], tr: "Deniz yıldızlı kum", trRecipe: "Deniz yıldızı tarifi" },
};
