import { defineRecipe } from "../../packages/geo/src/index";

// Honeycomb tile: honey-toned base with three hexagonal honeycomb cells on top.
export default defineRecipe({
  id: "deco.path.honeycomb_tile_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["tile", "floor", "honeycomb", "hexagon"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const slab = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), g.color(p.tone ? "apricot" : "honey", 3)), [0, 0, 0]);
    const cellC = g.color(p.tone ? "apricot" : "honey", 2);
    const hex = g.paint(
      g.lathe([[0, 0], { p: [0.19, 0], r: g.P1 }, { p: [0.19, 0.03], r: g.P1 }, [0, 0.03]], { segments: 6, startDeg: 30 }),
      cellC,
    );
    const cells = g.merge(g.stand(hex, [-0.18, 0.04, -0.11]), g.stand(hex, [0.18, 0.04, -0.11]), g.stand(hex, [0, 0.04, 0.2]));
    return g.merge(slab, cells);
  },
});
