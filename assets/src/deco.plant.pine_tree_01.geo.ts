import { defineRecipe } from "../../packages/geo/src/index";

// Pine tree: three chubby cone tiers, a rounded top at the very peak, short trunk.
export default defineRecipe({
  id: "deco.plant.pine_tree_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["treeSmall"],
  tags: ["tree", "plant", "pine"],
  params: {
    spreadU: { min: 7, max: 10, step: 1, default: 9 },
  },
  build(g, p) {
    const bark = g.color("clay", 3);
    const needle = g.color("grass", 3);
    const needleLight = g.color("grass", 2);
    const R0 = p.spreadU / 16;
    const trunk = g.stand(g.paint(g.cylinder(0.08, 0.1, 0.5, g.P1), bark), [0, 0, 0]);
    const tiers = [
      { r: R0, h: 0.75, y: 0.38, c: needle },
      { r: R0 * 0.76, h: 0.66, y: 0.86, c: needleLight },
    ];
    const parts = tiers.map((t, i) =>
      g.at(
        g.paint(
          g.lathe([
            [0, 0],
            { p: [t.r, 0], r: g.P2 },
            [0, t.h],
          ]),
          t.c,
        ),
        [0, t.y, 0],
        [g.rand(-2, 2), i * 23, g.rand(-2, 2)],
      ),
    );
    const topR = R0 * 0.52;
    const top = g.at(
      g.paint(
        g.lathe([
          [0, 0],
          { p: [topR, 0], r: g.P2 },
          { p: [0.05, 0.62], r: g.P1 },
          [0, 0.62],
        ]),
        needle,
      ),
      [0, 1.3, 0],
      [g.rand(-2, 2), 0, g.rand(-2, 2)],
    );
    return g.merge(trunk, ...parts, top);
  },
});
