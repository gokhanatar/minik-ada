import { defineRecipe } from "../../packages/geo/src/index";

// Target rug: three concentric round layers, darkening from the outside in.
export default defineRecipe({
  id: "deco.rug.target_rug_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "round", "rings"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["sky", "coral", "mint"] as const;
    const t = tones[p.tone] ?? "sky";
    const disc = (r: number, y0: number, y1: number) =>
      g.lathe([
        [0, y0],
        { p: [r, y0], r: g.P1 },
        { p: [r, y1], r: g.P1 },
        [0, y1],
      ]);
    return g.merge(
      g.paint(disc(0.46, 0, 0.026), g.color(t, 1)),
      g.paint(disc(0.32, 0.01, 0.036), g.color("honey", 1)),
      g.paint(disc(0.18, 0.02, 0.046), g.color(t, 3)),
    );
  },
});
