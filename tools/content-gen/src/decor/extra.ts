import type { DecorSpec } from "./types";

// Extra rug, seat, table and play decor that fill the collection pages up to 12 entries.
const RUG = { category: "rug", overlap: "flat", material: "fabric", step: 15, inputs: [["res.proc.cloth_01", 3]], layer: 1, scale: "LIMITED" } as const;

export const DECOR: Record<string, DecorSpec> = {
  "deco.rug.diamond_rug_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], tr: "Baklava halı", trRecipe: "Baklava halı tarifi" },
  "deco.rug.target_rug_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], tr: "Halkalı halı", trRecipe: "Halkalı halı tarifi" },
  "deco.rug.patchwork_rug_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], tr: "Yama halı", trRecipe: "Yama halı tarifi" },
  "deco.rug.dot_rug_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], tr: "Benekli halı", trRecipe: "Benekli halı tarifi" },

  "deco.seat.bar_stool_01": { category: "seat", overlap: "deco", material: "metal", step: 45, inputs: [["res.raw.metal_01", 2], ["res.proc.cloth_01", 1]], tr: "Bar taburesi", trRecipe: "Bar taburesi tarifi" },
  "deco.seat.high_back_chair_01": { category: "seat", overlap: "deco", material: "wood", step: 45, inputs: [["res.raw.wood_01", 4], ["res.proc.cloth_01", 1]], tr: "Sırtlı sandalye", trRecipe: "Sandalye tarifi" },
  "deco.seat.loveseat_01": { category: "seat", overlap: "deco", material: "fabric", step: 45, inputs: [["res.proc.cloth_01", 4], ["res.raw.wood_01", 2]], tr: "İkili kanepe", trRecipe: "Kanepe tarifi" },

  "deco.table.round_side_table_01": { category: "table", overlap: "solid", material: "wood", step: 45, inputs: [["res.raw.wood_01", 2]], tr: "Yuvarlak sehpa", trRecipe: "Yuv. sehpa tarifi" },
  "deco.table.writing_desk_01": { category: "table", overlap: "solid", material: "wood", step: 45, inputs: [["res.raw.wood_01", 5], ["res.raw.metal_01", 1]], tr: "Yazı masası", trRecipe: "Yazı masası tarifi" },
  "deco.table.work_bench_01": { category: "table", overlap: "solid", material: "wood", step: 45, inputs: [["res.raw.wood_01", 6], ["res.raw.metal_01", 1]], tr: "Tezgah", trRecipe: "Tezgah tarifi" },
  "deco.table.dining_table_01": { category: "table", overlap: "solid", material: "wood", step: 45, inputs: [["res.raw.wood_01", 8], ["res.proc.cloth_01", 1]], tr: "Yemek masası", trRecipe: "Yemek masası tarifi" },

  "deco.play.sandbox_01": { category: "play", overlap: "solid", material: "wood", step: 45, inputs: [["res.raw.wood_01", 5], ["res.raw.clay_01", 1]], tr: "Kum havuzu", trRecipe: "Kum havuzu tarifi" },
  "deco.play.balance_beam_01": { category: "play", overlap: "solid", material: "wood", step: 45, inputs: [["res.raw.wood_01", 5]], tr: "Denge kütüğü", trRecipe: "Denge kütüğü tarifi" },
};
