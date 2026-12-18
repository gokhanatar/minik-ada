import { defineRecipe } from "../../packages/geo/src/index";

// Marble path (cell-drawn): cream base, two pastel-veined squares in opposite quadrants: a checkerboard layout.
export default defineRecipe({
  id: "deco.path.marble_path_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["path", "marble", "stone", "line", "cell", "path_marble"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const vein = (["lavender", "mint", "sky"] as const)[p.tone] ?? "lavender";
    const base = g.color("pebble", 1);
    const sq = g.color(vein, 1);
    const slab = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), base), [0, 0, 0]);
    const tile = (x: number, z: number) => g.stand(g.paint(g.roundedBox([0.46, 0.03, 0.46], g.P1), sq), [x, 0.04, z]);
    return g.merge(slab, tile(-0.25, -0.25), g.lod(1) && tile(0.25, 0.25));
  },
});
