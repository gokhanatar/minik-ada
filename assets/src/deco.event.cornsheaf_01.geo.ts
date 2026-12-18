import { defineRecipe } from "../../packages/geo/src/index";

// Corn sheaf: upright bundle of stalks tied in the middle, leaves fanning out at the top (Harvest Festival).
export default defineRecipe({
  id: "deco.event.cornsheaf_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["corn", "sheaf", "harvest", "autumn"],
  params: {
    heightU: { min: 12, max: 16, step: 2, default: 14 },
  },
  build(g, p) {
    const H = p.heightU / 16;
    const stalk = g.color("honey", 2);
    const tie = g.color("coral", 3);
    const bundle = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.14, 0], r: g.P1 },
        { p: [0.08, H * 0.45], smooth: true },
        { p: [0.16, H * 0.95], smooth: true },
        [0, H],
      ]),
      stalk,
    );
    const band = g.lod(1) ? g.at(g.paint(g.cylinder(0.1, 0.1, 0.06), tie), [0, H * 0.42, 0]) : null;
    return g.merge(bundle, band);
  },
});
