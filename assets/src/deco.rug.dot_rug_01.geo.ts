import { defineRecipe } from "../../packages/geo/src/index";

// Benekli halı: açık dikdörtgen zemin, üstünde yuvarlak renkli benekler.
export default defineRecipe({
  id: "deco.rug.dot_rug_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "dots", "rectangle"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["coral", "sky", "grass"] as const;
    const t = tones[p.tone] ?? "coral";
    const disc = (r: number, y0: number, y1: number) =>
      g.lathe([
        [0, y0],
        { p: [r, y0], r: g.P1 },
        { p: [r, y1], r: g.P1 },
        [0, y1],
      ]);
    const base = g.at(g.paint(g.plate(g.rect(1.2, 0.8), 0.03), g.color("honey", 1)), [0, 0.015, 0], [90, 0, 0]);
    const dot = g.paint(disc(0.09, 0, 0.02), g.color(t, 3));
    const dots = [-0.4, 0, 0.4].flatMap((x) => [-0.22, 0.22].map((z) => g.at(dot, [x, 0.03, z])));
    return g.merge(base, ...dots);
  },
});
