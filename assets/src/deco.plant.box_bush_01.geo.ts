import { defineRecipe } from "../../packages/geo/src/index";

// Kutu çalı: köşeleri yumuşak, kutu biçiminde budanmış şimşir; isteğe bağlı minik çiçekler.
export default defineRecipe({
  id: "deco.plant.box_bush_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["bush"],
  tags: ["bush", "plant", "boxwood"],
  params: {
    widthU: { min: 10, max: 14, step: 1, default: 12 },
    flowers: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const leaf = g.color("grass", 3);
    const bloom = g.color("honey", 1);
    const w = p.widthU / 32;
    const hy = 0.29;
    let box = g.superellipsoid([w, hy, 0.34], 0.3, 0.3);
    box = g.paint(g.flattenBase(g.asym(g.lumpy(box, 0.015, 5), 0.02), -hy * 0.95), leaf);
    let flowers = null;
    if (p.flowers && g.lod(0)) {
      const f = g.paint(g.scale(g.sphere(0.035), [1, 0.6, 1]), bloom);
      flowers = g.merge(g.at(f, [w * 0.4, hy - 0.01, 0.1]), g.at(f, [-w * 0.5, hy - 0.02, -0.12]), g.at(f, [w * 0.92, 0.05, 0.15]), g.at(f, [0.05, 0.1, 0.33]));
    }
    return g.merge(box, flowers);
  },
});
