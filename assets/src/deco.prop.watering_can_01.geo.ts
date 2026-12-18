import { defineRecipe } from "../../packages/geo/src/index";

// Watering can: chubby body, thin spout reaching forward with a rose head, handle on top.
export default defineRecipe({
  id: "deco.prop.watering_can_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["watering", "can", "garden", "prop"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["mint", "sky", "coral"] as const;
    const main = g.color(tones[p.tone] ?? "mint", 2);
    const dark = g.color(tones[p.tone] ?? "mint", 3);
    const body = g.stand(g.paint(g.cylinder(0.12, 0.13, 0.22, g.P1), main), [0, 0, 0]);
    const spout = g.at(g.paint(g.cylinder(0.018, 0.026, 0.26, g.P1), main), [0.2, 0.18, 0], [0, 0, -50]);
    const rose = g.lod(1) && g.at(g.paint(g.cone(0.045, 0.06, g.P1), dark), [0.31, 0.27, 0], [0, 0, 130]);
    const handle = g.at(g.paint(g.torus(0.09, 0.02, 180), dark), [-0.02, 0.21, 0], [90, 0, 0]);
    return g.merge(body, spout, rose, handle);
  },
});
