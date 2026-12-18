import { defineRecipe } from "../../packages/geo/src/index";

// Low stone wall section (1 edge): chubby stone body with a slightly overhanging, lighter coping on top.
export default defineRecipe({
  id: "deco.fence.stone_wall_01",
  kitVer: 1,
  sizeClass: "small",
  proportions: ["fence"],
  tags: ["wall", "stone", "line", "edge", "wall_stone"],
  params: {
    heightU: { min: 8, max: 11, step: 1, default: 9 },
  },
  sockets: (p) => [
    { id: "end_l", type: "rail", pos: [-0.5, (p.heightU / 16) * 0.5, 0], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, (p.heightU / 16) * 0.5, 0], normal: "+x" },
  ],
  build(g, p) {
    const H = p.heightU / 16;
    const body = g.stand(g.paint(g.roundedBox([1, H - 0.07, 0.26], g.P2), g.color("pebble", 2)), [0, 0, 0]);
    const cap = g.stand(g.paint(g.roundedBox([1, 0.08, 0.3], g.P1), g.color("pebble", 1)), [0, H - 0.08, 0]);
    return g.merge(body, cap);
  },
});
