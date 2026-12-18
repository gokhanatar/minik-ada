import { defineRecipe } from "../../packages/geo/src/index";

// Diamond-pattern rug: rectangular base with two nested rhombuses rotated 45 degrees on top.
export default defineRecipe({
  id: "deco.rug.diamond_rug_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "diamond", "rectangle"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["coral", "sky", "mint"] as const;
    const t = tones[p.tone] ?? "coral";
    const flat = (w: number, d: number, y: number, rot: number, c: ReturnType<typeof g.color>) =>
      g.at(g.paint(g.plate(g.rect(w, d), 0.03), c), [0, y, 0], [90, rot, 0]);
    return g.merge(
      flat(1.2, 0.9, 0.015, 0, g.color(t, 1)),
      flat(0.62, 0.62, 0.025, 45, g.color(t, 3)),
      flat(0.3, 0.3, 0.035, 45, g.color("honey", 2)),
    );
  },
});
