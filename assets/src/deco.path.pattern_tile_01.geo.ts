import { defineRecipe } from "../../packages/geo/src/index";

// Patterned tile: single-cell ceramic tile with a diamond rotated
// 45 degrees in the middle and a small square inset inside.
export default defineRecipe({
  id: "deco.path.pattern_tile_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["tile", "floor", "ceramic", "pattern"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const fam = (["sky", "mint", "lilac"] as const)[p.tone] ?? "sky";
    const slab = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), g.color("pebble", 1)), [0, 0, 0]);
    const diamond = g.stand(g.paint(g.roundedBox([0.6, 0.03, 0.6], g.P1), g.color(fam, 2)), [0, 0.04, 0], [0, 45, 0]);
    const eye = g.lod(1) && g.stand(g.paint(g.roundedBox([0.22, 0.03, 0.22], g.P1), g.color(fam, 1)), [0, 0.06, 0]);
    return g.merge(slab, diamond, eye);
  },
});
