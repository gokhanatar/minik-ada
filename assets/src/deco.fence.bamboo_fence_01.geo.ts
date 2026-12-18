import { defineRecipe } from "../../packages/geo/src/index";

// Bamboo fence section (1 edge): three chubby bamboo canes of different heights, a horizontal rail tied at the back.
export default defineRecipe({
  id: "deco.fence.bamboo_fence_01",
  kitVer: 1,
  sizeClass: "small",
  proportions: ["fence"],
  tags: ["fence", "bamboo", "tropical", "line", "edge", "fence_bamboo"],
  params: {
    heightU: { min: 9, max: 11, step: 1, default: 10 },
  },
  sockets: (p) => [
    { id: "end_l", type: "rail", pos: [-0.5, (p.heightU / 16) * 0.55, -0.06], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, (p.heightU / 16) * 0.55, -0.06], normal: "+x" },
  ],
  build(g, p) {
    const cane = g.color("sprout", 2);
    const tie = g.color("clay", 3);
    const H = p.heightU / 16;
    const pole = (x: number, h: number) => g.stand(g.paint(g.capsule(0.05, h), cane), [x, 0, 0]);
    const rail = g.at(g.paint(g.capsule(0.03, 1), tie), [0, H * 0.55, -0.06], [0, 0, 90]);
    return g.merge(pole(-0.33, H - 0.04), pole(0, H), pole(0.33, H - 0.07), rail);
  },
});
