import { defineRecipe } from "../../packages/geo/src/index";

// Stone path (cell-drawn): thin base filling the whole cell with flat slate stones on top; seamless with its neighbors.
export default defineRecipe({
  id: "deco.path.stone_path_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["path", "stone", "line", "cell", "path_stone"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const base = g.color(p.tone ? "clay" : "pebble", 3);
    const stone = g.color("pebble", p.tone ? 1 : 2);
    const slab = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), base), [0, 0, 0]);
    const flag = (w: number, d: number, x: number, z: number, yaw: number) =>
      g.stand(g.paint(g.roundedBox([w, 0.03, d], g.P1), stone), [x, 0.04, z], [0, yaw, 0]);
    return g.merge(slab, flag(0.42, 0.36, -0.2, -0.2, 8), flag(0.36, 0.4, 0.22, -0.12, -6), g.lod(1) && flag(0.5, 0.3, 0, 0.26, 4));
  },
});
