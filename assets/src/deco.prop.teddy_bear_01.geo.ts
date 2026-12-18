import { defineRecipe } from "../../packages/geo/src/index";

// Teddy bear: chubby sitting bear, round ears, light-colored snout, legs stretched forward.
export default defineRecipe({
  id: "deco.prop.teddy_bear_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["teddy", "bear", "toy", "prop"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const fur = g.color(p.tone ? "clay" : "apricot", 2);
    const pale = g.color(p.tone ? "clay" : "apricot", 1);
    const nose = g.color("clay", 4);
    const body = g.stand(g.paint(g.scale(g.sphere(0.13), [1, 1.08, 0.9]), fur), [0, 0.02, 0]);
    const head = g.at(g.paint(g.sphere(0.1), fur), [0, 0.35, 0.01]);
    const ear = g.paint(g.scale(g.sphere(0.04), [1, 1, 0.6]), fur);
    const ears = g.lod(1) && g.merge(g.at(ear, [-0.075, 0.43, 0]), g.at(ear, [0.075, 0.43, 0]));
    const muzzle = g.at(g.paint(g.scale(g.sphere(0.045), [1, 0.8, 0.8]), pale), [0, 0.33, 0.09]);
    const tip = g.lod(0) && g.at(g.paint(g.sphere(0.018), nose), [0, 0.345, 0.125]);
    const leg = g.paint(g.scale(g.sphere(0.055), [0.9, 0.8, 1.3]), fur);
    const legs = g.merge(g.at(leg, [-0.07, 0.05, 0.11]), g.at(leg, [0.07, 0.05, 0.11]));
    const arm = g.paint(g.capsule(0.035, 0.15), fur);
    const arms = g.merge(g.at(arm, [-0.12, 0.17, 0.03], [0, 0, 30]), g.at(arm, [0.12, 0.17, 0.03], [0, 0, -30]));
    return g.merge(body, head, ears, muzzle, tip, legs, arms);
  },
});
