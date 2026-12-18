import { defineRecipe } from "../../packages/geo/src/index";

// Large clay planter: wide-lipped terracotta body with a slightly swollen belly; a lush ball of leaves inside.
export default defineRecipe({
  id: "deco.plant.clay_planter_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["pot", "planter", "plant", "clay"],
  params: {
    plant: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const terra = g.color("apricot", 3);
    const rim = g.color("apricot", 2);
    const leaf = g.color("grass", 2);
    const soil = g.color("clay", 4);
    const pot = g.lathe([
      { p: [0, 0], c: terra },
      { p: [0.2, 0], r: g.P1 },
      { p: [0.3, 0.2], smooth: true },
      { p: [0.3, 0.36], r: g.P1 },
      { p: [0.34, 0.38], r: g.P1, c: rim },
      { p: [0.34, 0.46], r: g.P1 },
      { p: [0.29, 0.46], r: g.P1 },
      { p: [0.285, 0.42], c: soil },
      [0, 0.42],
    ]);
    let plant = null;
    if (p.plant) {
      const bush = g.at(g.paint(g.asym(g.lumpy(g.scale(g.sphere(0.24), [1.15, 0.9, 1.15]), 0.025, 4)), leaf), [0, 0.6, 0]);
      const sprout = g.paint(g.scale(g.sphere(0.07), [0.6, 1.6, 0.35]), leaf);
      plant = g.merge(bush, g.lod(0) && g.at(sprout, [0.16, 0.84, 0.04], [0, 0, -25]), g.lod(0) && g.at(sprout, [-0.12, 0.86, -0.06], [0, 40, 22]));
    }
    return g.merge(pot, plant);
  },
});
