import { defineRecipe } from "../../packages/geo/src/index";

// Wattle fence section (1 edge): a stake in the middle with three horizontal branches weaving
// alternately in front and behind.
export default defineRecipe({
  id: "deco.fence.wattle_fence_01",
  kitVer: 1,
  sizeClass: "small",
  proportions: ["fence"],
  tags: ["fence", "wattle", "branch", "forest", "line", "edge", "fence_wattle"],
  params: {
    heightU: { min: 8, max: 10, step: 1, default: 9 },
  },
  sockets: (p) => [
    { id: "end_l", type: "rail", pos: [-0.5, (p.heightU / 16) * 0.5, 0], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, (p.heightU / 16) * 0.5, 0], normal: "+x" },
  ],
  build(g, p) {
    const stakeC = g.color("clay", 4);
    const a = g.color("clay", 2);
    const b = g.color("clay", 3);
    const H = p.heightU / 16;
    const stake = g.stand(g.paint(g.cylinder(0.045, 0.05, H, g.P1), stakeC), [0, 0, 0]);
    const rod = (y: number, z: number, c: typeof a) => g.at(g.paint(g.capsule(0.045, 1), c), [0, y, z], [0, 0, 90]);
    return g.merge(stake, rod(H * 0.22, 0.05, a), rod(H * 0.5, -0.05, b), rod(H * 0.78, 0.05, a));
  },
});
