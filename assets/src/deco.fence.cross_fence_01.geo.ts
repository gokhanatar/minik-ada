import { defineRecipe } from "../../packages/geo/src/index";

// White wooden cross fence section (1 edge): bottom and top rails with two boards forming an X between them.
export default defineRecipe({
  id: "deco.fence.cross_fence_01",
  kitVer: 1,
  sizeClass: "small",
  proportions: ["fence"],
  tags: ["fence", "wood", "cross", "white", "line", "edge", "fence_cross"],
  params: {
    heightU: { min: 9, max: 11, step: 1, default: 10 },
  },
  sockets: (p) => [
    { id: "end_l", type: "rail", pos: [-0.5, (p.heightU / 16) * 0.5, 0], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, (p.heightU / 16) * 0.5, 0], normal: "+x" },
  ],
  build(g, p) {
    const paint = g.color("pebble", 1);
    const shade = g.color("pebble", 2);
    const H = p.heightU / 16;
    const yBot = 0.14, yTop = H - 0.05;
    const rail = (y: number) => g.at(g.paint(g.roundedBox([1, 0.09, 0.05], g.P1), paint), [0, y, 0]);
    const dy = yTop - yBot, span = 0.84;
    const ang = (Math.atan2(dy, span) * 180) / Math.PI;
    const len = Math.hypot(dy, span);
    const brace = (s: 1 | -1) => g.at(g.paint(g.roundedBox([len, 0.07, 0.04], g.P1), shade), [0, (yBot + yTop) / 2, s * 0.02], [0, 0, s * ang]);
    const base = g.stand(g.paint(g.roundedBox([1, 0.09, 0.05], g.P1), paint), [0, 0.05, 0]);
    return g.merge(base, rail(yTop), brace(1), brace(-1));
  },
});
