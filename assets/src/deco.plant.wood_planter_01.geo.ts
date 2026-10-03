import { defineRecipe } from "../../packages/geo/src/index";

// Ahşap ekim kutusu: pahlı tahta sandık, üst kenar çıtası, içinde sıra halinde çiçek tümsekleri.
export default defineRecipe({
  id: "deco.plant.wood_planter_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["planter", "plant", "wood", "flower"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const wood = g.color("clay", 2);
    const woodDark = g.color("clay", 3);
    const leaf = g.color("grass", 2);
    const bloom = g.color(p.tone ? "lilac" : "coral", 2);
    const W = 0.86;
    const D = 0.38;
    const box = g.at(g.paint(g.roundedBox([W, 0.3, D], g.P1), wood), [0, 0.15, 0]);
    const trim = g.lod(1) && g.at(g.paint(g.roundedBox([W + 0.04, 0.06, D + 0.04], g.P1), woodDark), [0, 0.31, 0]);
    const feet = g.lod(0) && g.merge(
      g.at(g.paint(g.roundedBox([0.1, 0.1, D + 0.02], g.P1), woodDark), [W * 0.36, 0.05, 0]),
      g.at(g.paint(g.roundedBox([0.1, 0.1, D + 0.02], g.P1), woodDark), [-W * 0.36, 0.05, 0]),
    );
    const parts = [box, trim, feet];
    const xs = [-0.26, 0, 0.26];
    xs.forEach((x, i) => {
      parts.push(g.at(g.paint(g.flattenBase(g.lumpy(g.sphere(0.13), 0.012, 7), -0.04), leaf), [x, 0.3, 0]));
      if (g.lod(0)) {
        const f = g.paint(g.scale(g.sphere(0.04), [1, 0.6, 1]), bloom);
        parts.push(g.at(f, [x + 0.03, 0.42, 0.04 * (i - 1)]));
      }
    });
    return g.merge(...parts);
  },
});
