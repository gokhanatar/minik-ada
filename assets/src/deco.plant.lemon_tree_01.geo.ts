import { defineRecipe } from "../../packages/geo/src/index";

// Lemon tree: thin trunk, ball-shaped crown, oval yellow lemons.
export default defineRecipe({
  id: "deco.plant.lemon_tree_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["treeSmall"],
  tags: ["tree", "plant", "lemon", "tropical", "fruit"],
  params: {
    heightU: { min: 30, max: 34, step: 2, default: 30 },
    lemons: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const bark = g.color("clay", 3);
    const leaf = g.color("sprout", 3);
    const lemon = g.color("honey", 1);
    const H = p.heightU / 16;
    const R = 0.46;
    const cy = H - R;
    const trunk = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.12, 0], r: g.P1 },
        { p: [0.06, 0.1], smooth: true },
        { p: [0.05, cy * 0.7], smooth: true },
        [0.045, cy],
        [0, cy],
      ]),
      bark,
    );
    const crown = g.at(g.paint(g.asym(g.lumpy(g.sphere(R), 0.035, 3)), leaf), [0, cy, 0]);
    let lemons = null;
    if (p.lemons && g.lod(1)) {
      const l = g.paint(g.scale(g.sphere(0.05), [1, 1.35, 1]), lemon);
      const dirs: [number, number, number][] = [
        [0.7, -0.3, 0.4],
        [-0.5, -0.1, 0.6],
        [0.2, -0.4, -0.7],
        [-0.6, 0.3, -0.3],
        [0.4, 0.5, 0.5],
      ];
      lemons = g.merge(
        ...dirs.map((d, i) => {
          if (i >= 2 && !g.lod(0)) return null;
          const k = Math.hypot(d[0], d[1], d[2]);
          return g.at(l, [(d[0] / k) * R, cy + (d[1] / k) * R, (d[2] / k) * R]);
        }),
      );
    }
    return g.merge(trunk, crown, lemons);
  },
});
