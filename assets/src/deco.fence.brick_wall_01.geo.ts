import { defineRecipe } from "../../packages/geo/src/index";

// Low brick wall section (1 edge): terracotta body, lighter brick band in the middle, stone coping on top.
export default defineRecipe({
  id: "deco.fence.brick_wall_01",
  kitVer: 1,
  sizeClass: "small",
  proportions: ["fence"],
  tags: ["wall", "brick", "line", "edge", "wall_brick"],
  params: {
    heightU: { min: 8, max: 11, step: 1, default: 9 },
  },
  sockets: (p) => [
    { id: "end_l", type: "rail", pos: [-0.5, (p.heightU / 16) * 0.5, 0], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, (p.heightU / 16) * 0.5, 0], normal: "+x" },
  ],
  build(g, p) {
    const H = p.heightU / 16;
    const body = g.stand(g.paint(g.roundedBox([1, H - 0.07, 0.24], g.P1), g.color("coral", 3)), [0, 0, 0]);
    const cap = g.stand(g.paint(g.roundedBox([1, 0.08, 0.28], g.P1), g.color("pebble", 1)), [0, H - 0.08, 0]);
    const band = g.lod(0) && g.stand(g.paint(g.roundedBox([1, 0.1, 0.26], g.P1), g.color("coral", 2)), [0, H * 0.42, 0]);
    return g.merge(body, cap, band);
  },
});
