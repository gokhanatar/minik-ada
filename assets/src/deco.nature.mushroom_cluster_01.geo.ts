import { defineRecipe } from "../../packages/geo/src/index";

// Mushroom cluster: three mushrooms of different heights, domed caps, light spots, mossy base.
export default defineRecipe({
  id: "deco.nature.mushroom_cluster_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["mushroom", "forest", "nature"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
    count: { min: 2, max: 3, step: 1, default: 3 },
  },
  build(g, p) {
    const stemC = g.color("pebble", 1);
    const cap = g.color(p.tone ? "honey" : "coral", 3);
    const moss = g.color("grass", 3);
    const one = (s: number) => {
      const stem = g.paint(
        g.lathe([
          [0, 0],
          { p: [0.05 * s, 0], r: g.P1 },
          { p: [0.04 * s, 0.16 * s], smooth: true },
          [0, 0.16 * s],
        ]),
        stemC,
      );
      const dome = g.at(
        g.paint(
          g.lathe([
            [0, 0],
            { p: [0.12 * s, 0], r: g.P1 },
            { p: [0.09 * s, 0.07 * s], smooth: true },
            [0, 0.1 * s],
          ]),
          cap,
        ),
        [0, 0.14 * s, 0],
      );
      return g.merge(stem, dome);
    };
    const defs: [number, number, number, number][] = [
      [0, 0, 1.6, 0],
      [0.18, 0.08, 1.1, 10],
      [-0.14, 0.12, 0.85, -12],
    ];
    const parts = [];
    defs.slice(0, p.count).forEach(([x, z, s, rz], i) => {
      if (i >= 2 && !g.lod(0)) return;
      parts.push(g.at(one(s), [x, 0.01, z], [0, i * 40, rz]));
    });
    if (g.lod(0)) {
      const spot = g.paint(g.scale(g.sphere(0.025), [1, 0.4, 1]), stemC);
      parts.push(g.at(spot, [0.06, 0.37, 0.05]), g.at(spot, [-0.07, 0.36, -0.03]));
    }
    parts.push(g.paint(g.flattenBase(g.scale(g.sphere(0.2), [1.4, 0.25, 1.2]), -0.01), moss));
    return g.merge(...parts);
  },
});
