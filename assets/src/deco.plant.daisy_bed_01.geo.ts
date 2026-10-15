import { defineRecipe } from "../../packages/geo/src/index";

// Papatya öbeği: alçak çimen yastığı, üstünde beyaz taç yapraklı, sarı göbekli papatyalar.
export default defineRecipe({
  id: "deco.plant.daisy_bed_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["flower", "plant", "daisy", "bed"],
  params: {
    count: { min: 3, max: 5, step: 1, default: 4 },
  },
  build(g, p) {
    const grass = g.color("grass", 2);
    const petal = g.color("pebble", 1);
    const heart = g.color("honey", 2);
    const cushion = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.24), [1.3, 0.45, 1.2]), 0.015, 5)), -0.02), grass);
    const flat = g.paint(g.scale(g.sphere(0.075), [1, 0.25, 1]), petal);
    const dot = g.paint(g.scale(g.sphere(0.03), [1, 0.6, 1]), heart);
    const spots: [number, number, number][] = [
      [0.08, 0.04, 0.2],
      [-0.14, -0.06, 0.17],
      [0.1, -0.14, 0.15],
      [-0.06, 0.15, 0.16],
      [0.2, 0.1, 0.13],
    ];
    const parts = [cushion];
    spots.slice(0, p.count).forEach(([x, z, y], i) => {
      if (i >= 2 && !g.lod(0)) return;
      parts.push(g.at(g.merge(flat, g.lod(0) && g.at(dot, [0, 0.015, 0])), [x, y, z], [8 * ((i % 3) - 1), i * 40, 6]));
    });
    return g.merge(...parts);
  },
});
