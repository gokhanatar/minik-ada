import { defineRecipe } from "../../packages/geo/src/index";

// Plank path (cell-drawn): four chubby planks running along z with alternating tones; ends at the cell border.
export default defineRecipe({
  id: "deco.path.plank_path_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["path", "wood", "line", "cell", "path_plank"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const fam = p.tone ? "apricot" : "clay";
    const a = g.color(fam, 2);
    const b = g.color(fam, 3);
    const plank = (x: number, c: typeof a, len: number) => g.stand(g.paint(g.roundedBox([0.235, 0.06, len], g.P1), c), [x, 0, 0]);
    return g.merge(plank(-0.375, a, 1), plank(-0.125, b, 0.98), plank(0.125, a, 1), plank(0.375, b, 0.98));
  },
});
