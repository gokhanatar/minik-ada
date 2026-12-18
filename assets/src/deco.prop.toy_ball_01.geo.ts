import { defineRecipe } from "../../packages/geo/src/index";

// Colorful ball: chubby play ball with segments in a repeating three-color order.
export default defineRecipe({
  id: "deco.prop.toy_ball_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["ball", "toy", "beach", "prop"],
  params: {
    sizeU: { min: 4, max: 6, step: 1, default: 5 },
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const R = p.sizeU / 32;
    const a = g.color("coral", 2);
    const b = g.color("pebble", 1);
    const c = g.color(p.tone ? "mint" : "sky", 2);
    const ball = g.lathe(g.arc([0, 0], R, -90, 90), { sectors: { count: 6, colors: [a, b, c] } });
    const cap = g.lod(0) && g.at(g.paint(g.cylinder(R * 0.28, R * 0.28, 0.02, g.P1), b), [0, R - 0.005, 0]);
    return g.merge(ball, cap);
  },
});
