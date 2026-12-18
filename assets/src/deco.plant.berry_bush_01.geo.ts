import { defineRecipe } from "../../packages/geo/src/index";

// Berry bush: upright oval mass of leaves, a small mound beside it, clusters of blueberries.
export default defineRecipe({
  id: "deco.plant.berry_bush_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["bush"],
  tags: ["bush", "plant", "berry", "fruit"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const leaf = g.color("grass", 2);
    const berry = g.color(p.tone ? "coral" : "sky", 3);
    const main = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.32), [0.95, 1.25, 0.95]), 0.035, 3)), -0.3), leaf);
    const side = g.lod(1) && g.at(g.paint(g.flattenBase(g.lumpy(g.sphere(0.18), 0.02, 4), -0.1), leaf), [0.3, 0, 0.1]);
    const parts = [g.at(main, [0, 0.3, 0]), side];
    if (g.lod(0)) {
      const b = g.paint(g.sphere(0.035), berry);
      const cluster = g.merge(g.at(b, [0, 0, 0]), g.at(b, [0.05, -0.03, 0.01]), g.at(b, [-0.02, -0.05, 0.03]));
      parts.push(g.at(cluster, [0.18, 0.55, 0.22]), g.at(cluster, [-0.24, 0.38, 0.16]));
    }
    return g.merge(...parts);
  },
});
