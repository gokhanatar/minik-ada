import { defineRecipe } from "../../packages/geo/src/index";

// Çiçek biçimli halı: altı yapraklı dalgalı çevre, ortada yuvarlak göbek.
export default defineRecipe({
  id: "deco.rug.flower_rug_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "flower", "round"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["lilac", "coral", "sky"] as const;
    const petal = g.color(tones[p.tone] ?? "lilac", 1);
    const heart = g.color("honey", 2);
    const R = 0.48;
    const n = 36;
    const outline = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = R * (0.8 + 0.2 * Math.cos(6 * a));
      outline.push({ p: [Math.cos(a) * r, Math.sin(a) * r] as const, smooth: true });
    }
    const body = g.at(g.paint(g.plate(outline, 0.03), petal), [0, 0.015, 0], [90, 0, 0]);
    const center = g.paint(
      g.lathe([
        [0, 0.01],
        { p: [0.16, 0.01], r: g.P1 },
        { p: [0.16, 0.04], r: g.P1 },
        [0, 0.04],
      ]),
      heart,
    );
    return g.merge(body, center);
  },
});
