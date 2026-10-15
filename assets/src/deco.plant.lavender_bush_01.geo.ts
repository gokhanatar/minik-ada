import { defineRecipe } from "../../packages/geo/src/index";

// Lavanta çalısı: alçak gri-yeşil tümsek, üstünden yükselen mor başaklar.
export default defineRecipe({
  id: "deco.plant.lavender_bush_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["bush"],
  tags: ["bush", "plant", "lavender", "flower"],
  params: {
    spikes: { min: 5, max: 7, step: 1, default: 6 },
  },
  build(g, p) {
    const leaf = g.color("mint", 3);
    const bloom = g.color("lavender", 3);
    const bloomLight = g.color("lavender", 2);
    const mound = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.28), [1.25, 0.7, 1.25]), 0.025, 4)), -0.08), leaf);
    const parts = [mound];
    for (let i = 0; i < p.spikes; i++) {
      if (i >= 2 && !g.lod(0)) break;
      const a = (i / p.spikes) * Math.PI * 2 + 0.4;
      const r = i % 2 ? 0.16 : 0.08;
      const spike = g.stand(g.paint(g.capsule(0.035, 0.2), i % 2 ? bloom : bloomLight), [0, 0, 0]);
      parts.push(g.at(spike, [Math.cos(a) * r, 0.17, Math.sin(a) * r], [Math.sin(a) * 12, 0, -Math.cos(a) * 12]));
    }
    return g.merge(...parts);
  },
});
