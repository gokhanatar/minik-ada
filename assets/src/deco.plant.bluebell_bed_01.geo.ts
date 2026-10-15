import { defineRecipe } from "../../packages/geo/src/index";

// Çan çiçeği öbeği: kavisli saplardan sarkan küçük mavi çanlar, şerit yapraklar.
export default defineRecipe({
  id: "deco.plant.bluebell_bed_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["flower", "plant", "bluebell", "forest", "bed"],
  params: {
    count: { min: 2, max: 3, step: 1, default: 3 },
  },
  build(g, p) {
    const stemC = g.color("grass", 3);
    const bell = g.color("sky", 3);
    const bellLight = g.color("sky", 2);
    const cup = g.lathe([
      [0, 0.05],
      { p: [0.02, 0.045], smooth: true },
      { p: [0.032, 0.005], r: g.P1 },
      [0, 0.012],
    ]);
    const defs: [number, number, number, number][] = [
      [0, 0, 0.28, 0],
      [0.13, 0.06, 0.22, 120],
      [-0.12, -0.05, 0.24, 240],
    ];
    const parts = [];
    defs.slice(0, p.count).forEach(([x, z, h, yaw], i) => {
      if (i >= 1 && !g.lod(1)) return;
      const stem = g.stand(g.paint(g.capsule(0.014, h), stemC), [0, 0, 0], [0, 0, -14]);
      const bells = g.merge(
        g.at(g.paint(cup, bell), [0.07, h - 0.08, 0]),
        g.at(g.paint(cup, bellLight), [0.04, h - 0.15, 0.01]),
        g.lod(0) && g.at(g.paint(cup, bell), [0.02, h - 0.22, -0.01]),
      );
      parts.push(g.at(g.merge(stem, bells), [x, 0, z], [0, yaw, 0]));
    });
    const blade = g.paint(g.scale(g.sphere(0.05), [0.4, 2.2, 0.16]), stemC);
    parts.push(g.at(blade, [0.05, 0.1, 0.06], [0, 30, -20]));
    if (g.lod(0)) parts.push(g.at(blade, [-0.06, 0.1, 0.04], [0, -50, 18]), g.at(blade, [0.02, 0.09, -0.07], [16, 80, 0]));
    return g.merge(...parts);
  },
});
