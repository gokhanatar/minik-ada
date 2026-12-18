import { defineRecipe } from "../../packages/geo/src/index";

// Bush: lumpy main ball sitting on the ground, two side balls, optional honey-colored berries.
export default defineRecipe({
  id: "deco.plant.bush_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["bush"],
  tags: ["bush", "plant"],
  params: {
    berries: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const leaf = g.color("grass", 3);
    const leafLight = g.color("grass", 2);
    const berry = g.color("honey", 2);
    const main = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.36), [1.1, 0.85, 1]), 0.045, 2.6)), -0.16), leaf);
    const side = g.paint(g.flattenBase(g.lumpy(g.sphere(0.24), 0.03, 3.4), -0.12), leafLight);
    const sides = g.merge(g.at(side, [0.36, -0.04, 0.12]), g.lod(1) && g.at(g.scale(side, 0.85), [-0.32, -0.06, -0.14]));
    let berries = null;
    if (p.berries && g.lod(0)) {
      const b = g.paint(g.sphere(0.035), berry);
      berries = g.merge(g.at(b, [0.16, 0.17, 0.3]), g.at(b, [-0.2, 0.2, 0.25]), g.at(b, [0.05, 0.3, -0.24]));
    }
    return g.merge(main, sides, berries);
  },
});
