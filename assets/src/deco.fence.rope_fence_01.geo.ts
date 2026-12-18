import { defineRecipe } from "../../packages/geo/src/index";

// Rope beach fence section (1 edge): round-topped wooden post in the middle with thick rope sagging to both sides.
export default defineRecipe({
  id: "deco.fence.rope_fence_01",
  kitVer: 1,
  sizeClass: "small",
  proportions: ["fence"],
  tags: ["fence", "rope", "beach", "line", "edge", "fence_rope"],
  params: {
    heightU: { min: 9, max: 11, step: 1, default: 10 },
  },
  sockets: (p) => [
    { id: "end_l", type: "rail", pos: [-0.5, p.heightU / 16 - 0.14, 0], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, p.heightU / 16 - 0.14, 0], normal: "+x" },
  ],
  build(g, p) {
    const wood = g.color("clay", 3);
    const ropeC = g.color("honey", 2);
    const H = p.heightU / 16;
    const post = g.stand(g.paint(g.cylinder(0.065, 0.07, H - 0.06, g.P1), wood), [0, 0, 0]);
    const cap = g.lod(1) && g.stand(g.paint(g.sphere(0.07), wood), [0, H - 0.13, 0]);
    const yr = H - 0.14;
    const pts: [number, number, number][] = [];
    const n = g.detail === 0 ? 10 : 4;
    for (let i = 0; i <= n; i++) {
      const x = -0.47 + (0.94 * i) / n;
      const sag = Math.sin((Math.abs(x) / 0.47) * Math.PI) * 0.09;
      pts.push([x, yr - sag, 0.075]);
    }
    const rope = g.paint(g.sweep(g.ngon(g.detail === 0 ? 6 : 4, 0.028), pts, { caps: true }), ropeC);
    return g.merge(post, cap, rope);
  },
});
