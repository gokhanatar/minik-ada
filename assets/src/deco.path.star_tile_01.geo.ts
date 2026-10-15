import { defineRecipe } from "../../packages/geo/src/index";

// Yıldız taş: gri taş taban, üstünde iki ters üçgenden oluşan altı köşeli kabartma yıldız.
export default defineRecipe({
  id: "deco.path.star_tile_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["tile", "floor", "stone", "star"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const slab = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), g.color("pebble", 3)), [0, 0, 0]);
    const starC = g.color(p.tone ? "honey" : "pebble", 1);
    const tri = (start: number) =>
      g.paint(g.lathe([[0, 0], { p: [0.4, 0], r: g.P1 }, { p: [0.4, 0.03], r: g.P1 }, [0, 0.03]], { segments: 3, startDeg: start }), starC);
    return g.merge(slab, g.stand(tri(90), [0, 0.04, 0]), g.stand(tri(270), [0, 0.04, 0]));
  },
});
