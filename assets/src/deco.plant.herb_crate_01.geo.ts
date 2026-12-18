import { defineRecipe } from "../../packages/geo/src/index";

// Vegetable crate: slatted wooden crate with cabbage heads and carrot tops inside.
export default defineRecipe({
  id: "deco.plant.herb_crate_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["planter", "plant", "vegetable", "crate", "wood"],
  params: {
    carrots: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const wood = g.color("clay", 2);
    const woodDark = g.color("clay", 3);
    const leaf = g.color("sprout", 2);
    const carrot = g.color("apricot", 3);
    const W = 0.66;
    const D = 0.46;
    const base = g.at(g.paint(g.roundedBox([W, 0.14, D], g.P1), woodDark), [0, 0.07, 0]);
    const slat = g.paint(g.roundedBox([W, 0.08, 0.05], g.P1), wood);
    const side = g.paint(g.roundedBox([0.05, 0.08, D], g.P1), wood);
    const slats = g.merge(
      g.at(slat, [0, 0.2, D / 2 - 0.025]),
      g.at(slat, [0, 0.2, -D / 2 + 0.025]),
      g.lod(1) && g.at(side, [W / 2 - 0.025, 0.2, 0]),
      g.lod(1) && g.at(side, [-W / 2 + 0.025, 0.2, 0]),
    );
    const cabbage = g.paint(g.lumpy(g.sphere(0.13), 0.015, 8), leaf);
    const parts = [base, slats, g.at(cabbage, [-0.15, 0.24, 0.06]), g.at(g.scale(cabbage, 0.85), [0.02, 0.23, -0.08])];
    if (p.carrots && g.lod(1)) {
      const top = g.paint(g.scale(g.sphere(0.05), [0.5, 1.6, 0.5]), leaf);
      const root = g.paint(g.scale(g.sphere(0.04), [1, 1.4, 1]), carrot);
      const one = g.merge(root, g.at(top, [0, 0.09, 0]));
      parts.push(g.at(one, [0.18, 0.2, 0.08], [0, 0, -10]));
      if (g.lod(0)) parts.push(g.at(one, [0.2, 0.2, -0.1], [0, 0, 12]));
    }
    return g.merge(...parts);
  },
});
