import { defineRecipe } from "../../packages/geo/src/index";

// Wrought-iron fence section (1 edge): spindle-shaped dark metal bars rising between two thin rails.
export default defineRecipe({
  id: "deco.fence.iron_fence_01",
  kitVer: 1,
  sizeClass: "small",
  proportions: ["fence"],
  tags: ["fence", "iron", "metal", "line", "edge", "fence_iron"],
  params: {
    heightU: { min: 9, max: 11, step: 1, default: 10 },
  },
  sockets: (p) => [
    { id: "end_l", type: "rail", pos: [-0.5, (p.heightU / 16) * 0.72, 0], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, (p.heightU / 16) * 0.72, 0], normal: "+x" },
  ],
  build(g, p) {
    const iron = g.color("pebble", 4);
    const tip = g.color("lavender", 3);
    const H = p.heightU / 16;
    const rail = (y: number) => g.at(g.paint(g.roundedBox([1, 0.05, 0.04], g.P1), iron), [0, y, 0]);
    const bar = (x: number, c: typeof iron) => g.stand(g.paint(g.scale(g.sphere(0.04), [0.9, (H - 0.04) / 0.08, 0.9]), c), [x, 0.04, 0]);
    return g.merge(rail(0.12), rail(H * 0.72), bar(-0.3, iron), bar(0, tip), bar(0.3, iron));
  },
});
