import { defineRecipe } from "../../packages/geo/src/index";

// Pier planks (cell-drawn): three thick deck boards running along x with dark joints between them.
export default defineRecipe({
  id: "deco.path.dock_path_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["path", "wood", "dock", "line", "cell", "path_dock"],
  params: {
    worn: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const a = g.color("clay", p.worn ? 1 : 2);
    const b = g.color("clay", 3);
    const plank = (z: number, c: typeof a, len: number) => g.stand(g.paint(g.roundedBox([len, 0.07, 0.31], g.P1), c), [0, 0, z]);
    return g.merge(plank(-0.33, a, 1), plank(0, b, 0.97), plank(0.33, a, 1));
  },
});
