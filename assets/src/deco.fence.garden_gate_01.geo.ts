import { defineRecipe } from "../../packages/geo/src/index";

// Wooden garden gate (1 edge): the same white pickets as the wooden fence, two rails, a diagonal brace and a latch.
export default defineRecipe({
  id: "deco.fence.garden_gate_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["fence"],
  tags: ["fence", "gate", "picket", "wood"],
  params: {
    pickets: { min: 3, max: 4, step: 1, default: 4 },
  },
  sockets: [
    { id: "end_l", type: "rail", pos: [-0.5, 0.29, -0.04], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, 0.29, -0.04], normal: "+x" },
  ],
  build(g, p) {
    const white = g.color("pebble", 1);
    const wood = g.color("clay", 3);
    const n = p.pickets;
    const span = 0.8;
    const pickets = Array.from({ length: n }, (_, i) => {
      const x = -span / 2 + (span * i) / (n - 1);
      const h = 0.56 + 0.06 * Math.cos((x / span) * Math.PI);
      return g.stand(g.paint(g.roundedBox([0.12, h, 0.06], g.P1), white), [x, 0, 0.02]);
    });
    const rail = (y: number) => g.at(g.paint(g.roundedBox([1, 0.09, 0.05], g.P1), wood), [0, y, -0.04]);
    const dy = 0.3, len = Math.hypot(0.8, dy);
    const brace = g.lod(1) && g.at(g.paint(g.roundedBox([len, 0.07, 0.04], g.P1), wood), [0, 0.29, -0.04], [0, 0, (Math.atan2(dy, 0.8) * 180) / Math.PI]);
    const latch = g.lod(0) && g.at(g.paint(g.sphere(0.04), g.color("pebble", 4)), [0.44, 0.3, 0.08]);
    return g.merge(...pickets, rail(0.14), rail(0.44), brace, latch);
  },
});
