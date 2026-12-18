import { defineRecipe } from "../../packages/geo/src/index";

// Flowering cherry: forked trunk, balls of pink blossom cloud, fallen petals on the ground.
export default defineRecipe({
  id: "deco.plant.cherry_tree_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["treeSmall"],
  tags: ["tree", "plant", "cherry", "blossom"],
  params: {
    heightU: { min: 28, max: 34, step: 2, default: 32 },
    petals: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const bark = g.color("clay", 4);
    const bloom = g.color("coral", 1);
    const bloomDeep = g.color("coral", 2);
    const H = p.heightU / 16;
    const cy = H - 0.42;
    const trunk = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.15, 0], r: g.P1 },
        { p: [0.09, 0.12], smooth: true },
        { p: [0.075, cy * 0.55], smooth: true },
        [0.06, cy * 0.6],
        [0, cy * 0.6],
      ]),
      bark,
    );
    const fork = g.paint(g.capsule(0.05, cy * 0.5), bark);
    const forks = g.merge(g.at(fork, [0.12, cy * 0.75, 0], [0, 0, -28]), g.at(fork, [-0.11, cy * 0.75, 0.03], [0, 20, 30]));
    const cloud = g.paint(g.lumpy(g.sphere(0.42), 0.04, 3), bloom);
    const crown = g.merge(
      g.at(g.scale(cloud, [1.1, 0.85, 1.1]), [0, cy, 0]),
      g.at(g.paint(g.lumpy(g.scale(g.sphere(0.24), 1.2), 0.03, 3.5), bloomDeep), [0.42, cy - 0.12, 0.12]),
      g.lod(1) && g.at(g.paint(g.lumpy(g.scale(g.sphere(0.24), 1.15), 0.03, 3.5), bloom), [-0.4, cy - 0.08, -0.15]),
    );
    let petals = null;
    if (p.petals && g.lod(0)) {
      const pt = g.paint(g.scale(g.sphere(0.05), [1, 0.25, 0.8]), bloomDeep);
      petals = g.merge(g.at(pt, [0.4, 0.012, 0.3]), g.at(pt, [-0.35, 0.012, 0.4]), g.at(pt, [0.25, 0.012, -0.45]));
    }
    return g.merge(trunk, forks, crown, petals);
  },
});
