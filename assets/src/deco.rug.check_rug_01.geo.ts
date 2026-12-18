import { defineRecipe } from "../../packages/geo/src/index";

// Checkered rug: four colors of square tiles in a 3x3 checkerboard layout on a square base.
export default defineRecipe({
  id: "deco.rug.check_rug_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "check", "square"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const base = g.color("pebble", 1);
    const tile = g.color(p.tone ? "mint" : "lavender", 2);
    const S = 1.14;
    const c = S / 3;
    const flat = (w: number, y: number, x: number, z: number, col: ReturnType<typeof g.color>) =>
      g.at(g.paint(g.plate(g.rect(w, w), 0.03), col), [x, y, z], [90, 0, 0]);
    const tiles = [
      [0, -c],
      [0, c],
      [-c, 0],
      [c, 0],
    ].map(([x, z]) => flat(c - 0.03, 0.025, x!, z!, tile));
    return g.merge(flat(S, 0.015, 0, 0, base), ...tiles);
  },
});
