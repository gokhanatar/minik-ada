import { defineRecipe } from "../../packages/geo/src/index";

// Adobe wall section (1 edge): plastered body with soft corners, a brick patch showing where the plaster has fallen off.
export default defineRecipe({
  id: "deco.fence.adobe_wall_01",
  kitVer: 1,
  sizeClass: "small",
  proportions: ["fence"],
  tags: ["wall", "adobe", "clay", "line", "edge", "wall_adobe"],
  params: {
    heightU: { min: 8, max: 11, step: 1, default: 10 },
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  sockets: (p) => [
    { id: "end_l", type: "rail", pos: [-0.5, (p.heightU / 16) * 0.5, 0], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, (p.heightU / 16) * 0.5, 0], normal: "+x" },
  ],
  build(g, p) {
    const H = p.heightU / 16;
    const plaster = g.color(p.tone ? "pebble" : "apricot", 1);
    const body = g.stand(g.paint(g.roundedBox([1, H, 0.3], g.P2), plaster), [0, 0, 0]);
    const patch = g.lod(0) && g.at(g.paint(g.roundedBox([0.24, 0.12, 0.31], g.P1), g.color("clay", 3)), [0.2, H * 0.55, 0]);
    return g.merge(body, patch);
  },
});
