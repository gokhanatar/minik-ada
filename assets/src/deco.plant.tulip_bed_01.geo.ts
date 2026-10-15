import { defineRecipe } from "../../packages/geo/src/index";

// Lale öbeği: toprak tümseğinden yükselen saplar, kupa biçimli lale başları, uzun yapraklar.
export default defineRecipe({
  id: "deco.plant.tulip_bed_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["flower", "plant", "tulip", "bed"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
    count: { min: 3, max: 5, step: 1, default: 5 },
  },
  build(g, p) {
    const soil = g.color("clay", 3);
    const stemC = g.color("grass", 3);
    const tones = ["coral", "honey", "lilac"] as const;
    const t = tones[p.tone] ?? "coral";
    const cupA = g.color(t, 2);
    const cupB = g.color(t, 1);
    const mound = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.3, 0], r: g.P1 },
        { p: [0.22, 0.06], smooth: true },
        [0, 0.07],
      ]),
      soil,
    );
    const cup = g.lathe([
      [0, 0],
      { p: [0.05, 0.03], smooth: true },
      { p: [0.048, 0.1], r: g.P1 },
      [0, 0.085],
    ]);
    const spots: [number, number, number][] = [
      [0, 0, 0.32],
      [0.14, 0.06, 0.26],
      [-0.13, -0.08, 0.28],
      [0.06, -0.15, 0.24],
      [-0.12, 0.13, 0.22],
    ];
    const parts = [mound];
    spots.slice(0, p.count).forEach(([x, z, h], i) => {
      const lod = i < 2 || g.lod(0);
      if (!lod) return;
      const stem = g.stand(g.paint(g.capsule(0.016, h), stemC), [0, 0, 0]);
      const head = g.at(g.paint(cup, i % 2 ? cupB : cupA), [0, h - 0.01, 0]);
      parts.push(g.at(g.merge(stem, head), [x, 0.04, z], [0, i * 70, (i % 3) * 4 - 4]));
    });
    if (g.lod(0)) {
      const leaf = g.paint(g.scale(g.sphere(0.05), [0.5, 2.2, 0.2]), stemC);
      parts.push(g.at(leaf, [0.06, 0.13, 0.06], [0, 20, -18]), g.at(leaf, [-0.08, 0.12, -0.02], [0, 70, 16]));
    }
    return g.merge(...parts);
  },
});
