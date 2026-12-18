import { defineRecipe } from "../../packages/geo/src/index";

// Apple tree: short trunk, flat wide crown, red apples on the branches and on the ground.
export default defineRecipe({
  id: "deco.plant.apple_tree_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["treeSmall"],
  tags: ["tree", "plant", "apple", "fruit"],
  params: {
    heightU: { min: 30, max: 36, step: 2, default: 30 },
    apples: { min: 0, max: 2, step: 1, default: 2 },
  },
  build(g, p) {
    const bark = g.color("clay", 3);
    const leaf = g.color("grass", 2);
    const apple = g.color("coral", 3);
    const H = p.heightU / 16;
    const ry = 0.42;
    const cy = H - ry;
    const trunk = g.stand(g.paint(g.cylinder(0.07, 0.11, cy, g.P1), bark), [0, 0, 0]);
    const crown = g.at(g.paint(g.asym(g.lumpy(g.superellipsoid([0.75, ry, 0.7], 0.7, 0.9), 0.05, 2.2)), leaf), [0, cy, 0]);
    const parts = [trunk, crown];
    if (p.apples > 0 && g.lod(1)) {
      const a = g.paint(g.sphere(0.06), apple);
      const pts: [number, number, number][] = [
        [0.6, cy - 0.22, 0.25],
        [-0.45, cy - 0.25, 0.45],
        [0.1, cy - 0.28, -0.6],
        [-0.6, cy - 0.15, -0.2],
      ];
      const n = p.apples === 1 ? 2 : 4;
      for (let i = 0; i < n; i++) if (i < 2 || g.lod(0)) parts.push(g.at(a, pts[i]!));
      if (p.apples === 2 && g.lod(0)) parts.push(g.at(a, [0.35, 0.06, 0.45]), g.at(a, [-0.3, 0.06, -0.4]));
    }
    return g.merge(...parts);
  },
});
