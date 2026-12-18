import { defineRecipe } from "../../packages/geo/src/index";

// Papyrus: thin stems rising from a clump of leaves at the base, with flat tufted heads at their tips.
export default defineRecipe({
  id: "deco.plant.papyrus_bush_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["bush"],
  tags: ["bush", "plant", "papyrus", "tropical"],
  params: {
    stalks: { min: 3, max: 4, step: 1, default: 4 },
  },
  build(g, p) {
    const stem = g.color("grass", 3);
    const tuft = g.color("sprout", 2);
    const clump = g.paint(g.flattenBase(g.lumpy(g.scale(g.sphere(0.2), [1.2, 0.8, 1.2]), 0.02, 5), -0.06), stem);
    const defs: [number, number, number, number][] = [
      [0.06, 0.04, 0.62, 0],
      [-0.1, 0.06, 0.52, 120],
      [0.02, -0.1, 0.56, 240],
      [0.12, -0.08, 0.46, 60],
    ];
    const parts = [clump];
    defs.slice(0, p.stalks).forEach(([x, z, h, yaw], i) => {
      const lean = 8 + i * 3;
      const s = g.stand(g.paint(g.capsule(0.025, h), stem), [0, 0, 0]);
      const head = g.at(g.paint(g.scale(g.sphere(0.1), [1.2, 0.35, 1.2]), tuft), [0, h, 0]);
      parts.push(g.at(g.merge(s, i < 2 || g.lod(0) ? head : null), [x, 0.04, z], [0, yaw, lean]));
    });
    return g.merge(...parts);
  },
});
