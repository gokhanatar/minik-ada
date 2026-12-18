import { defineRecipe } from "../../packages/geo/src/index";

// Clover tile: light green base with a chubby four-leaf clover relief in the middle.
export default defineRecipe({
  id: "deco.path.clover_tile_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["tile", "floor", "clover", "forest"],
  params: {
    leaves: { min: 3, max: 4, step: 1, default: 4 },
  },
  build(g, p) {
    const slab = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), g.color("sprout", 1)), [0, 0, 0]);
    const leafC = g.color("grass", 2);
    const leaf = g.paint(g.flattenBase(g.scale(g.sphere(0.07), [2.1, 0.45, 2.1]), -0.012), leafC);
    const n = p.leaves;
    const parts = Array.from({ length: n }, (_, i) => {
      const a = ((360 / n) * i + 45) * (Math.PI / 180);
      return g.stand(leaf, [Math.cos(a) * 0.15, 0.04, Math.sin(a) * 0.15]);
    });
    return g.merge(slab, ...parts);
  },
});
