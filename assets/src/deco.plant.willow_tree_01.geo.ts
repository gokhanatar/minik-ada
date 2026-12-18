import { defineRecipe } from "../../packages/geo/src/index";

// Willow: trunk, round top and a bell-shaped curtain of leaves hanging toward the ground.
export default defineRecipe({
  id: "deco.plant.willow_tree_01",
  kitVer: 1,
  sizeClass: "large",
  themed: true,
  proportions: ["treeLarge"],
  tags: ["tree", "plant", "willow", "large"],
  params: {
    heightU: { min: 50, max: 58, step: 2, default: 54 },
    drape: { min: 0, max: 2, step: 1, default: 1 },
  },
  build(g, p) {
    const bark = g.color("clay", 3);
    const leaf = g.color("mint", 3);
    const leafLight = g.color("mint", 2);
    const H = p.heightU / 16;
    const R = 1.05;
    const low = 0.7 - p.drape * 0.15;
    const trunk = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.3, 0], r: g.P1 },
        { p: [0.17, 0.18], smooth: true },
        { p: [0.15, H * 0.4], smooth: true },
        [0.12, H - 0.6],
        [0, H - 0.6],
      ]),
      bark,
    );
    const curtain = g.paint(
      g.asym(
        g.lumpy(
          g.lathe([
            [0, H],
            { p: [R * 0.7, H - 0.12], smooth: true },
            { p: [R, H - 0.7], smooth: true },
            { p: [R * 1.08, low + 0.25], smooth: true },
            { p: [R * 1.02, low], r: g.P1 },
            { p: [R * 0.7, low + 0.12], r: g.P1 },
            [0, H - 1.0],
          ]),
          0.05,
          2.2,
        ),
      ),
      leaf,
    );
    const tuft = g.paint(g.lumpy(g.sphere(0.4), 0.04, 3), leafLight);
    const tufts = g.merge(g.at(tuft, [0.35, H - 0.1, 0.2]), g.lod(0) && g.at(g.scale(tuft, 0.8), [-0.4, H - 0.2, -0.15]));
    return g.merge(trunk, curtain, tufts);
  },
});
