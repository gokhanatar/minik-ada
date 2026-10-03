import type { DecorSpec } from "./types";

const RUG = { category: "rug", overlap: "flat", material: "fabric", step: 15, inputs: [["res.proc.cloth_01", 3]], layer: 1, scale: "LIMITED" } as const;

// Süs, ufak eşya, oyun ve halı grubu (İP-16 dekor dalgası).
export const DECOR: Record<string, DecorSpec> = {
  // heykeller
  "deco.statue.bunny_statue_01": { category: "statue", overlap: "deco", material: "stone", step: 15, inputs: [["res.raw.stone_01", 3]], tr: "Tavşan heykeli", trRecipe: "Tavşan heykel tarifi" },
  "deco.statue.whale_statue_01": { category: "statue", overlap: "deco", material: "stone", step: 15, inputs: [["res.raw.stone_01", 3]], theme: ["tropical"], tr: "Balina heykeli", trRecipe: "Balina heykel tarifi" },
  "deco.statue.owl_statue_01": { category: "statue", overlap: "deco", material: "stone", step: 15, inputs: [["res.raw.stone_01", 2], ["res.raw.wood_01", 1]], theme: ["forest"], tr: "Baykuş heykeli", trRecipe: "Baykuş heykel tarifi" },
  "deco.statue.snowman_statue_01": { category: "statue", overlap: "deco", material: "stone", step: 15, inputs: [["res.raw.stone_01", 2], ["res.raw.fiber_01", 1]], tr: "Kardan adam", trRecipe: "Kardan adam tarifi" },
  // tabelalar, direkler, kemerler
  "deco.sign.shop_sign_01": { category: "sign", overlap: "deco", material: "wood", step: 90, inputs: [["res.raw.wood_01", 3]], tr: "Dükkan tabelası", trRecipe: "Dükkan tabela tarifi" },
  "deco.sign.chalk_board_01": { category: "sign", overlap: "deco", material: "wood", step: 90, inputs: [["res.raw.wood_01", 2], ["res.raw.stone_01", 1]], tr: "Kara tahta tabela", trRecipe: "Kara tahta tarifi" },
  "deco.sign.name_board_01": { category: "sign", overlap: "deco", material: "wood", step: 90, inputs: [["res.raw.wood_01", 3]], tr: "İsim panosu", trRecipe: "İsim panosu tarifi" },
  "deco.sign.flag_pole_01": { category: "sign", overlap: "deco", material: "metal", step: 90, inputs: [["res.raw.metal_01", 1], ["res.raw.fiber_01", 2]], tr: "Bayrak direği", trRecipe: "Bayrak direği tarifi" },
  "deco.sign.pennant_pole_01": { category: "sign", line: 48, overlap: "deco", material: "fabric", step: 90, inputs: [["res.raw.wood_01", 2], ["res.raw.fiber_01", 2]], theme: ["tropical"], tr: "Flama direği", trRecipe: "Flama direği tarifi" },
  "deco.sign.windsock_pole_01": { category: "sign", overlap: "deco", material: "fabric", step: 90, inputs: [["res.raw.metal_01", 1], ["res.raw.fiber_01", 2]], theme: ["tropical"], tr: "Rüzgar çorabı", trRecipe: "Rüzgar çorabı tarifi" },
  "deco.sign.flower_arch_01": { category: "sign", overlap: "deco", material: "wood", step: 90, inputs: [["res.raw.wood_01", 6], ["res.raw.fiber_01", 4]], tr: "Çiçekli kemer", trRecipe: "Çiçekli kemer tarifi" },
  "deco.sign.entry_arch_01": { category: "sign", overlap: "deco", material: "wood", step: 90, inputs: [["res.raw.wood_01", 8]], theme: ["forest"], tr: "Giriş takı", trRecipe: "Giriş takı tarifi" },
  // ufak eşyalar
  "deco.prop.wicker_basket_01": { category: "prop", overlap: "small", material: "plant", step: 15, inputs: [["res.raw.fiber_01", 3]], theme: ["forest"], tr: "Hasır sepet", trRecipe: "Hasır sepet tarifi" },
  "deco.prop.book_stack_01": { category: "prop", overlap: "small", material: "paper", step: 15, inputs: [["res.raw.fiber_01", 2], ["res.raw.wood_01", 1]], tr: "Kitap yığını", trRecipe: "Kitap yığını tarifi" },
  "deco.prop.toy_ball_01": { category: "prop", overlap: "small", material: "fabric", step: 15, inputs: [["res.raw.fiber_01", 2]], theme: ["tropical"], tr: "Renkli top", trRecipe: "Renkli top tarifi" },
  "deco.prop.teddy_bear_01": { category: "prop", overlap: "small", material: "fabric", step: 15, inputs: [["res.proc.cloth_01", 2], ["res.raw.fiber_01", 1]], tr: "Oyuncak ayı", trRecipe: "Oyuncak ayı tarifi" },
  "deco.prop.tea_kettle_01": { category: "prop", overlap: "small", material: "metal", step: 15, inputs: [["res.raw.metal_01", 2]], tr: "Çaydanlık", trRecipe: "Çaydanlık tarifi" },
  "deco.prop.watering_can_01": { category: "prop", overlap: "small", material: "metal", step: 15, inputs: [["res.raw.metal_01", 2]], tr: "Sulama kabı", trRecipe: "Sulama kabı tarifi" },
  "deco.prop.snow_sled_01": { category: "prop", overlap: "small", material: "wood", step: 15, inputs: [["res.raw.wood_01", 3]], tr: "Kızak", trRecipe: "Kızak tarifi" },
  "deco.prop.sand_castle_01": { category: "prop", overlap: "small", material: "stone", step: 15, inputs: [["res.raw.stone_01", 3]], theme: ["tropical"], tr: "Kumdan kale", trRecipe: "Kumdan kale tarifi" },
  "deco.prop.sand_bucket_01": { category: "prop", overlap: "small", material: "clay", step: 15, inputs: [["res.raw.clay_01", 2], ["res.raw.wood_01", 1]], theme: ["tropical"], tr: "Kova ve kürek", trRecipe: "Kova kürek tarifi" },
  "deco.prop.lifebuoy_post_01": { category: "prop", overlap: "deco", material: "wood", step: 15, inputs: [["res.raw.wood_01", 2], ["res.raw.fiber_01", 2]], theme: ["tropical"], tr: "Can simidi direği", trRecipe: "Can simidi tarifi" },
  "deco.prop.flower_cart_01": { category: "prop", overlap: "deco", material: "wood", step: 15, inputs: [["res.raw.wood_01", 3], ["res.raw.fiber_01", 1]], tr: "Çiçek arabası", trRecipe: "Çiçek arabası tarifi" },
  // etkileşimli ve oyun
  "deco.play.swing_frame_01": { category: "play", overlap: "solid", material: "wood", step: 45, inputs: [["res.raw.wood_01", 6], ["res.raw.fiber_01", 2]], theme: ["forest"], tr: "Salıncak", trRecipe: "Salıncak tarifi" },
  "deco.play.seesaw_01": { category: "play", overlap: "solid", material: "wood", step: 45, inputs: [["res.raw.wood_01", 5], ["res.raw.stone_01", 1]], tr: "Tahterevalli", trRecipe: "Tahterevalli tarifi" },
  "deco.play.basket_hoop_01": { category: "play", overlap: "solid", material: "metal", step: 45, inputs: [["res.raw.metal_01", 2], ["res.raw.wood_01", 2]], tr: "Basket potası", trRecipe: "Basket potası tarifi" },
  "deco.play.soccer_goal_01": { category: "play", overlap: "solid", material: "metal", step: 45, inputs: [["res.raw.metal_01", 3], ["res.raw.fiber_01", 3]], tr: "Futbol kalesi", trRecipe: "Futbol kalesi tarifi" },
  "deco.play.music_box_01": { category: "play", overlap: "solid", material: "wood", step: 45, inputs: [["res.raw.wood_01", 2], ["res.raw.metal_01", 1]], tr: "Müzik kutusu", trRecipe: "Müzik kutusu tarifi" },
  "deco.play.wind_chime_01": { category: "play", overlap: "solid", material: "metal", step: 45, inputs: [["res.raw.metal_01", 2], ["res.raw.wood_01", 2]], theme: ["tropical"], tr: "Rüzgar çanı", trRecipe: "Rüzgar çanı tarifi" },
  "deco.play.kite_pole_01": { category: "play", overlap: "solid", material: "fabric", step: 45, inputs: [["res.raw.fiber_01", 2], ["res.raw.wood_01", 1]], theme: ["tropical"], tr: "Uçurtma direği", trRecipe: "Uçurtma direk tarifi" },
  "deco.play.bird_feeder_01": { category: "play", overlap: "solid", material: "wood", step: 45, inputs: [["res.raw.wood_01", 3]], theme: ["forest"], tr: "Kuş yemliği", trRecipe: "Kuş yemliği tarifi" },
  "deco.play.telescope_01": { category: "play", overlap: "solid", material: "metal", step: 45, inputs: [["res.raw.metal_01", 2], ["res.proc.glass_01", 1]], theme: ["forest"], tr: "Teleskop", trRecipe: "Teleskop tarifi" },
  // halı ve örtüler
  "deco.rug.round_braid_rug_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], theme: ["forest"], tr: "Örgü halı", trRecipe: "Örgü halı tarifi" },
  "deco.rug.stripe_rug_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], tr: "Çizgili halı", trRecipe: "Çizgili halı tarifi" },
  "deco.rug.oval_mat_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], tr: "Oval paspas", trRecipe: "Oval paspas tarifi" },
  "deco.rug.flower_rug_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], theme: ["tropical"], tr: "Çiçek halı", trRecipe: "Çiçek halı tarifi" },
  "deco.rug.check_rug_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], tr: "Kareli halı", trRecipe: "Kareli halı tarifi" },
  "deco.rug.geo_kilim_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], tr: "Desenli kilim", trRecipe: "Desenli kilim tarifi" },
  "deco.rug.fringe_kilim_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], tr: "Saçaklı kilim", trRecipe: "Saçaklı kilim tarifi" },
  "deco.rug.picnic_cloth_01": { ...RUG, inputs: [["res.proc.cloth_01", 3]], theme: ["forest"], tr: "Piknik örtüsü", trRecipe: "Piknik örtüsü tarifi" },
};
