import { defineRecipe } from "../../packages/geo/src/index";

// Stepping stones (cell-drawn): three flat round stones sunk into
// the ground within the cell; the ground shows between them.
export default defineRecipe({
  id: "deco.path.stepstone_path_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["path", "stone", "stepping", "line", "cell", "path_stepstone"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const a = g.color(p.tone ? "clay" : "pebble", 2);
    const b = g.color(p.tone ? "clay" : "pebble", 1);
    const stone = (r: number, x: number, z: number, c: typeof a, sx: number) =>
      g.stand(g.paint(g.flattenBase(g.scale(g.sphere(r), [sx, 0.32, 1]), -r * 0.12), c), [x, 0, z]);
    return g.merge(
      stone(0.2, -0.24, -0.22, a, 1.1),
      stone(0.19, 0.24, 0.22, b, 1.1),
      g.lod(1) && stone(0.12, 0.26, -0.26, a, 1),
    );
  },
});
