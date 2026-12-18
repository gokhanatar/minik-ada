import { defineRecipe } from "../../packages/geo/src/index";

// Clipped topiary ball: a neat ball of leaves on a short trunk, optionally a second smaller ball.
export default defineRecipe({
  id: "deco.plant.topiary_bush_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["bush"],
  tags: ["bush", "plant", "topiary"],
  params: {
    tiers: { min: 1, max: 2, step: 1, default: 2 },
  },
  build(g, p) {
    const bark = g.color("clay", 3);
    const leaf = g.color("grass", 3);
    const leafLight = g.color("grass", 2);
    if (p.tiers === 1) {
      const stem = g.stand(g.paint(g.cylinder(0.05, 0.06, 0.32, g.P1), bark), [0, 0, 0]);
      const ball = g.at(g.paint(g.lumpy(g.sphere(0.3), 0.012, 6), leaf), [0, 0.56, 0]);
      const root = g.lod(0) && g.paint(g.flattenBase(g.lumpy(g.sphere(0.12), 0.01, 7), -0.02), leafLight);
      return g.merge(stem, ball, root);
    }
    const low = g.paint(g.flattenBase(g.lumpy(g.sphere(0.3), 0.012, 6), -0.26), leaf);
    const stem = g.at(g.paint(g.cylinder(0.04, 0.04, 0.14, g.P1), bark), [0, 0.6, 0]);
    const top = g.at(g.paint(g.lumpy(g.sphere(0.18), 0.01, 7), leafLight), [0, 0.72, 0]);
    return g.merge(g.at(low, [0, 0.26, 0]), stem, top);
  },
});
