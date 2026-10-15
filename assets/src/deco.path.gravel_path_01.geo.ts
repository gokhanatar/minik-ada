import { defineRecipe } from "../../packages/geo/src/index";

// Çakıl yol (hücre çizimi): açık tonlu ince taban, üstüne serpiştirilmiş yassı çakıllar (yakın görünüm).
export default defineRecipe({
  id: "deco.path.gravel_path_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["path", "gravel", "stone", "line", "cell", "path_gravel"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const base = g.color(p.tone ? "honey" : "pebble", 1);
    const pebA = g.color("pebble", 2);
    const pebB = g.color("pebble", 3);
    const slab = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), base), [0, 0, 0]);
    let bits = null;
    if (g.lod(0)) {
      const peb = (x: number, z: number, s: number, c: typeof pebA) =>
        g.stand(g.paint(g.scale(g.sphere(0.05), [s, 0.45, s * 0.8]), c), [x, 0.04, z]);
      bits = g.merge(peb(-0.28, -0.22, 1.2, pebA), peb(0.24, -0.3, 1, pebB), peb(0.05, 0.12, 1.3, pebB), peb(-0.2, 0.3, 0.9, pebA));
    }
    return g.merge(slab, bits);
  },
});
