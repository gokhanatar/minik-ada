import { defineRecipe } from "../../packages/geo/src/index";

// Spruce: narrow and tall, four dark green tiers, rounded pointed top.
export default defineRecipe({
  id: "deco.plant.spruce_tree_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["treeSmall"],
  tags: ["tree", "plant", "spruce", "forest"],
  params: {
    spreadU: { min: 6, max: 8, step: 1, default: 7 },
    tiers: { min: 3, max: 4, step: 1, default: 4 },
  },
  build(g, p) {
    const bark = g.color("clay", 4);
    const needle = g.color("grass", 4);
    const needleLight = g.color("grass", 3);
    const R0 = p.spreadU / 16;
    const n = g.lod(1) ? p.tiers : 3;
    const trunk = g.stand(g.paint(g.cylinder(0.06, 0.08, 0.4, g.P1), bark), [0, 0, 0]);
    const span = 1.55;
    const parts = [];
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const r = R0 * (1 - t * 0.6);
      const h = 0.62 - t * 0.2;
      parts.push(
        g.at(
          g.paint(
            g.lathe([
              [0, 0],
              { p: [r, 0], r: g.P1 },
              { p: [r * 0.75, 0.08], smooth: true },
              [0, h],
            ]),
            i % 2 ? needleLight : needle,
          ),
          [0, 0.3 + (span * i) / n, 0],
          [g.rand(-2, 2), i * 19, g.rand(-2, 2)],
        ),
      );
    }
    const tip = g.at(
      g.paint(
        g.lathe([
          [0, 0],
          { p: [R0 * 0.3, 0], r: g.P1 },
          { p: [0.04, 0.45], r: g.P1 },
          [0, 0.45],
        ]),
        needle,
      ),
      [0, 0.3 + span, 0],
    );
    return g.merge(trunk, ...parts, tip);
  },
});
