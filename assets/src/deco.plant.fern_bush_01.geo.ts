import { defineRecipe } from "../../packages/geo/src/index";

// Fern: long flat fronds spreading out and up from the center, a curled fiddlehead in the middle.
export default defineRecipe({
  id: "deco.plant.fern_bush_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["bush"],
  tags: ["bush", "plant", "fern", "forest"],
  params: {
    fronds: { min: 6, max: 8, step: 1, default: 7 },
  },
  build(g, p) {
    const leaf = g.color("grass", 3);
    const leafLight = g.color("sprout", 2);
    const frond = g.paint(g.scale(g.sphere(0.2), [1.6, 0.14, 0.42]), leaf);
    const ring = g.radial(g.at(frond, [0.24, 0.2, 0], [0, 0, 40]), p.fronds, 10);
    const core = g.paint(g.flattenBase(g.sphere(0.12), -0.04), leafLight);
    const curl = g.lod(0) && g.stand(g.paint(g.capsule(0.025, 0.36), leafLight), [0, 0.04, 0], [0, 0, 8]);
    return g.merge(core, ring, curl);
  },
});
