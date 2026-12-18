import { defineRecipe } from "../../packages/geo/src/index";

// Arched metal garden gate (1 edge): the same spindle bars as the
// wrought-iron fence, a half arch on top, a gilded ball at the peak.
export default defineRecipe({
  id: "deco.fence.iron_gate_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["fence"],
  tags: ["fence", "gate", "iron", "metal", "arch"],
  params: {
    bars: { min: 3, max: 4, step: 1, default: 4 },
  },
  sockets: [
    { id: "end_l", type: "rail", pos: [-0.5, 0.36, 0], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, 0.36, 0], normal: "+x" },
  ],
  build(g, p) {
    const iron = g.color("pebble", 4);
    const gold = g.color("honey", 2);
    const yA = 0.36, legs = 0.12, rise = 0.14, span = 0.9;
    const rail = (y: number) => g.at(g.paint(g.roundedBox([1, 0.05, 0.04], g.P1), iron), [0, y, 0]);
    const archM = g.stand(g.paint(g.arch(span, rise, 0.05, 0.04, { legs }), iron), [0, yA, 0]);
    const n = p.bars;
    const bars = Array.from({ length: n }, (_, i) => {
      const x = -0.33 + (0.66 * i) / (n - 1);
      const top = yA + legs + rise * Math.sqrt(Math.max(0, 1 - (x / (span / 2)) ** 2));
      const h = top - 0.06;
      return g.stand(g.paint(g.scale(g.sphere(0.04), [0.9, h / 0.08, 0.9]), iron), [x, 0.06, 0]);
    });
    const knob = g.lod(0) && g.stand(g.paint(g.sphere(0.04), gold), [0, yA + legs + rise + 0.04, 0]);
    return g.merge(rail(0.1), rail(yA), archM, ...bars, knob);
  },
});
