import { defineRecipe } from "../../packages/geo/src/index";

// Yuvarlak kafe masası: tombul yuvarlak tabla, tek ayak, geniş yuvarlak taban.
export default defineRecipe({
  id: "deco.table.cafe_round_table_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["table"],
  tags: ["table", "cafe", "metal", "surface"],
  params: {
    radiusU: { min: 5, max: 7, step: 1, default: 6 },
  },
  build(g, p) {
    const R = p.radiusU / 16;
    const top = g.color("pebble", 1);
    const metal = g.color("sky", 4);
    const H = 0.56;
    const slab = g.stand(g.paint(g.cylinder(R, R - 0.02, 0.08, g.P1), top), [0, H - 0.08, 0]);
    const stem = g.stand(g.paint(g.cylinder(0.04, 0.045, H - 0.1, g.P1), metal), [0, 0.05, 0]);
    const foot = g.stand(g.paint(g.cylinder(0.12, 0.2, 0.08, g.P1), metal), [0, 0, 0]);
    const collar = g.lod(1) && g.stand(g.paint(g.cylinder(0.09, 0.07, 0.08, g.P1), metal), [0, H - 0.14, 0]);
    const m = g.merge(slab, stem, foot, collar);
    return g.markSurface(m, "top", [0, H, 0], [R * 1.4, R * 1.4]);
  },
});
