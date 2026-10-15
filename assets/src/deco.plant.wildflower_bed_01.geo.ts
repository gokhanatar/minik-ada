import { defineRecipe } from "../../packages/geo/src/index";

// Kır çiçeği karışımı: çimen tutamları arasında farklı boylarda karışık renkli küçük çiçekler.
export default defineRecipe({
  id: "deco.plant.wildflower_bed_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["flower", "plant", "wildflower", "bed"],
  params: {
    count: { min: 3, max: 5, step: 1, default: 5 },
  },
  build(g, p) {
    const grass = g.color("grass", 2);
    const cols = [g.color("coral", 2), g.color("honey", 1), g.color("coral", 1), g.color("honey", 2)];
    const tuft = g.paint(g.flattenBase(g.lumpy(g.scale(g.sphere(0.12), [1.4, 0.8, 1.4]), 0.02, 7), -0.03), grass);
    const parts = [g.at(tuft, [0.06, 0, 0.04]), g.lod(1) && g.at(g.scale(tuft, 0.8), [-0.14, 0, -0.08])];
    const spots: [number, number, number][] = [
      [0.02, 0.02, 0.3],
      [0.16, -0.06, 0.22],
      [-0.15, 0.06, 0.26],
      [0.05, 0.16, 0.18],
      [-0.06, -0.16, 0.24],
      [0.18, 0.14, 0.16],
      [-0.2, -0.12, 0.2],
    ];
    spots.slice(0, p.count).forEach(([x, z, h], i) => {
      if (i >= 2 && !g.lod(0)) return;
      const stem = g.stand(g.paint(g.capsule(0.012, h), grass), [0, 0, 0]);
      const head = g.at(g.paint(g.scale(g.sphere(0.04), [1, 0.6, 1]), cols[i % 4]!), [0, h, 0]);
      parts.push(g.at(g.merge(stem, head), [x, 0, z], [i * 4 - 10, i * 45, (i % 3) * 7 - 7]));
    });
    return g.merge(...parts);
  },
});
