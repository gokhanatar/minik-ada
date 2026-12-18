import { defineRecipe } from "../../packages/geo/src/index";

// Flowered ceramic tile: cream base, segmented two-color petal disc and a honey-colored center.
export default defineRecipe({
  id: "deco.path.floral_tile_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["tile", "floor", "ceramic", "flower"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const fam = (["coral", "lilac", "sky"] as const)[p.tone] ?? "coral";
    const slab = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), g.color("pebble", 1)), [0, 0, 0]);
    const petals = g.lathe([[0, 0], { p: [0.24, 0], r: g.P1 }, { p: [0.24, 0.03], r: g.P1 }, [0, 0.03]], {
      sectors: { count: 10, colors: [g.color(fam, 2), g.color(fam, 1)] },
    });
    const heart = g.lod(1) && g.paint(g.flattenBase(g.scale(g.sphere(0.06), [1, 0.5, 1]), -0.01), g.color("honey", 2));
    return g.merge(slab, g.stand(petals, [0, 0.04, 0]), heart && g.stand(heart, [0, 0.06, 0]));
  },
});
