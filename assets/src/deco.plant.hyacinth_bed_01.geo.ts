import { defineRecipe } from "../../packages/geo/src/index";

// Sümbül öbeği: kalın kısa saplar üstünde yumrulu çiçek başakları, dik şerit yapraklar.
export default defineRecipe({
  id: "deco.plant.hyacinth_bed_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["flower", "plant", "hyacinth", "bed"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
    count: { min: 3, max: 4, step: 1, default: 4 },
  },
  build(g, p) {
    const leafC = g.color("grass", 2);
    const tones = ["lavender", "sky", "coral"] as const;
    const t = tones[p.tone] ?? "lavender";
    const bloom = g.color(t, 2);
    const bloomLight = g.color(t, 1);
    const spike = (c: typeof bloom) => g.paint(g.lumpy(g.capsule(0.05, 0.17), 0.012, 14), c);
    const spots: [number, number, number][] = [
      [0, 0, 0.12],
      [0.13, 0.05, 0.08],
      [-0.12, -0.06, 0.09],
      [0.02, -0.14, 0.07],
    ];
    const parts = [];
    spots.slice(0, p.count).forEach(([x, z, h], i) => {
      if (i >= 2 && !g.lod(0)) return;
      const stem = g.stand(g.paint(g.capsule(0.02, h + 0.04), leafC), [0, 0, 0]);
      parts.push(g.at(g.merge(stem, g.stand(spike(i % 2 ? bloomLight : bloom), [0, h, 0])), [x, 0, z], [0, i * 50, i * 3 - 4]));
    });
    const blade = g.paint(g.scale(g.sphere(0.05), [0.45, 2.4, 0.18]), leafC);
    parts.push(g.at(blade, [0.06, 0.1, 0.08], [0, 30, -16]), g.at(blade, [-0.07, 0.1, 0.05], [0, -40, 14]));
    if (g.lod(0)) parts.push(g.at(blade, [0.02, 0.09, -0.08], [12, 80, 0]));
    return g.merge(...parts);
  },
});
