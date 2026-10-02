import { defineRecipe, doorLeaves, um, withHullSockets } from "../../packages/geo/src/index";

// Çift kapı: 32 U boşluğa iki kanat, iki menteşe, ortada iki tokmak. Kanat biçimi değişken
// parametre (tahta / tablalı / lomboz).
export default defineRecipe({
  id: "part.open.door_double_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["door", "double", "opening", "wood"],
  params: {
    style: { min: 0, max: 2, step: 1, default: 1 },
  },
  build(g, p) {
    return withHullSockets(...doorLeaves(g, um(32), 2, p.style));
  },
});
