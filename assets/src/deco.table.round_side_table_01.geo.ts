import { defineRecipe } from "../../packages/geo/src/index";

// Yuvarlak yan sehpa: ince yuvarlak tabla, orta ayak, geniş taban.
export default defineRecipe({
  id: "deco.table.round_side_table_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["table", "side", "round", "surface"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const top = g.color(p.tone ? "mint" : "honey", 2);
    const wood = g.color("clay", 3);
    const H = 0.42;
    const slab = g.stand(g.paint(g.cylinder(0.2, 0.2, 0.05, g.P1), top), [0, H - 0.05, 0]);
    const post = g.stand(g.paint(g.cylinder(0.03, 0.035, H - 0.05, g.P1), wood), [0, 0, 0]);
    const foot = g.stand(g.paint(g.cylinder(0.13, 0.15, 0.03, g.P1), wood), [0, 0, 0]);
    const m = g.merge(slab, post, foot);
    return g.markSurface(m, "top", [0, H, 0], [0.3, 0.3]);
  },
});
