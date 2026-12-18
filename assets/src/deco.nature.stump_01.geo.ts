import { defineRecipe } from "../../packages/geo/src/index";

// Stump: bark flaring at the roots, growth rings on top, a sprout leaf beside it.
export default defineRecipe({
  id: "deco.nature.stump_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  tags: ["stump", "wood", "nature"],
  params: {
    heightU: { min: 4, max: 6, step: 1, default: 5 },
    sprout: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const bark = g.color("clay", 3);
    const wood = g.color("clay", 1);
    const ring = g.color("clay", 2);
    const leaf = g.color("grass", 2);
    const H = p.heightU / 16;
    const stump = g.lathe([
      { p: [0, 0], c: bark },
      { p: [0.244, 0], r: g.P1 },
      { p: [0.21, 0.05], smooth: true },
      { p: [0.19, H * 0.45], smooth: true },
      { p: [0.19, H], r: g.P1, c: wood },
      { p: [0.13, H], c: ring },
      { p: [0.1, H], c: wood },
      { p: [0.05, H], c: ring },
      [0, H],
    ]);
    const sprout =
      p.sprout && g.lod(1) ? g.at(g.paint(g.scale(g.sphere(0.06), [0.55, 1.4, 0.35]), leaf), [0.12, H + 0.06, 0.05], [0, 30, -20]) : null;
    return g.asym(g.merge(stump, sprout), 0.03);
  },
});
