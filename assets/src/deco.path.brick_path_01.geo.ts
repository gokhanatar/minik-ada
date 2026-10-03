import { defineRecipe } from "../../packages/geo/src/index";

// Tuğla yol (hücre çizimi): kiremit tonlu taban, üstünde şaşırtmalı dizilmiş koyu tuğlalar.
export default defineRecipe({
  id: "deco.path.brick_path_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["path", "brick", "line", "cell", "path_brick"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const fam = p.tone ? "apricot" : "coral";
    const base = g.color(fam, 2);
    const brick = g.color(fam, 3);
    const slab = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), base), [0, 0, 0]);
    const b = (x: number, z: number) => g.stand(g.paint(g.roundedBox([0.44, 0.03, 0.2], g.P1), brick), [x, 0.04, z]);
    return g.merge(slab, b(-0.25, -0.3), b(0.25, 0), g.lod(1) && b(-0.25, 0.3));
  },
});
