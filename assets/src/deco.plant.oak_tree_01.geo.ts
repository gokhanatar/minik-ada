import { defineRecipe } from "../../packages/geo/src/index";

// Oak: thick trunk flaring at the roots, two thick branches, three large lumpy crown balls.
export default defineRecipe({
  id: "deco.plant.oak_tree_01",
  kitVer: 1,
  sizeClass: "large",
  themed: true,
  proportions: ["treeLarge"],
  tags: ["tree", "plant", "oak", "large"],
  params: {
    heightU: { min: 52, max: 64, step: 4, default: 56 },
    acorns: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const bark = g.color("clay", 3);
    const leaf = g.color("grass", 3);
    const leafLight = g.color("grass", 2);
    const acorn = g.color("honey", 3);
    const H = p.heightU / 16;
    const R = 1.0;
    const crownY = H - R * 0.8;
    const trunk = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.42, 0], r: g.P1 },
        { p: [0.24, 0.2], smooth: true },
        { p: [0.2, crownY * 0.55], smooth: true },
        [0.16, crownY],
        [0, crownY],
      ]),
      bark,
    );
    const branch = g.paint(g.capsule(0.08, 0.9), bark);
    const branches = g.merge(
      g.at(branch, [0.32, crownY * 0.78, 0.05], [0, 0, -50]),
      g.lod(1) && g.at(branch, [-0.28, crownY * 0.82, -0.12], [0, 30, 48]),
    );
    const crown = g.at(g.paint(g.asym(g.lumpy(g.scale(g.sphere(R), [1.1, 0.8, 1]), 0.08, 1.8)), leaf), [0, crownY, 0]);
    const side = g.paint(g.lumpy(g.sphere(0.55), 0.05, 2.6), leafLight);
    const sides = g.merge(
      g.at(side, [0.85, crownY - 0.25, 0.25]),
      g.at(g.scale(side, 0.85), [-0.75, crownY - 0.15, -0.35]),
      g.lod(0) && g.at(g.scale(side, 0.7), [0.1, crownY - 0.3, -0.85]),
    );
    let acorns = null;
    if (p.acorns && g.lod(0)) {
      const a = g.paint(g.scale(g.sphere(0.06), [1, 1.3, 1]), acorn);
      acorns = g.merge(g.at(a, [0.55, 0.05, 0.6]), g.at(a, [-0.6, 0.05, 0.45]), g.at(a, [0.2, 0.05, -0.7]));
    }
    return g.merge(trunk, branches, crown, sides, acorns);
  },
});
