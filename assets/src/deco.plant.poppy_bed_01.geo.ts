import { defineRecipe } from "../../packages/geo/src/index";

// Gelincik öbeği: ince eğik saplar, yarım kase kırmızı çiçekler, koyu göbekler.
export default defineRecipe({
  id: "deco.plant.poppy_bed_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["flower", "plant", "poppy", "bed"],
  params: {
    count: { min: 3, max: 5, step: 1, default: 4 },
  },
  build(g, p) {
    const stemC = g.color("grass", 3);
    const petal = g.color("coral", 3);
    const dark = g.color("clay", 4);
    const tuft = g.paint(g.flattenBase(g.lumpy(g.scale(g.sphere(0.16), [1.3, 0.5, 1.3]), 0.015, 6), -0.03), stemC);
    const bowl = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.035, 0.01], smooth: true },
        { p: [0.065, 0.045], r: g.P1 },
        [0, 0.03],
      ]),
      petal,
    );
    const spots: [number, number, number][] = [
      [0.02, 0.02, 0.34],
      [0.15, -0.05, 0.28],
      [-0.14, 0.04, 0.3],
      [0.05, 0.16, 0.24],
      [-0.06, -0.16, 0.26],
      [0.18, 0.14, 0.2],
    ];
    const parts = [tuft];
    spots.slice(0, p.count).forEach(([x, z, h], i) => {
      if (i >= 2 && !g.lod(0)) return;
      const stem = g.stand(g.paint(g.capsule(0.012, h), stemC), [0, 0, 0]);
      const center = g.lod(0) && i < 3 && g.at(g.paint(g.sphere(0.018), dark), [0, h + 0.02, 0]);
      parts.push(g.at(g.merge(stem, g.at(bowl, [0, h - 0.01, 0]), center), [x, 0.02, z], [i * 3 - 6, i * 55, (i % 2) * 10 - 5]));
    });
    return g.merge(...parts);
  },
});
