import { defineRecipe, doorLeaves, um, withHullSockets } from "../../packages/geo/src/index";

// Kapı: kasa (üst ve yanlarda 1 U taşar) ve içinde kanat; kanat biçimi tahta / tablalı /
// lomboz pencereli. Genişlik tutamacı 16 ya da 32 U (duvar boşluğuyla eşleşir), yükseklik 24 U.
// Arka yüzde kasaya takılan pim (duvarın açıklık deliğine), sol yanda menteşe soketi (aç/kapa).
export default defineRecipe({
  id: "part.open.door_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["door", "opening", "wood"],
  params: {
    wid: { min: 16, max: 32, step: 16, default: 16 },
    style: { min: 0, max: 2, step: 1, default: 1 },
  },
  handles: { wid: "width" },
  build(g, p) {
    return withHullSockets(...doorLeaves(g, um(p.wid), 1, p.style));
  },
});
