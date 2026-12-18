import { defineRecipe } from "../../packages/geo/src/index";

// Striped rectangular rug: three crosswise color stripes on a light base (thin plates).
export default defineRecipe({
  id: "deco.rug.stripe_rug_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "stripe", "rectangle"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["sky", "mint", "coral"] as const;
    const t = tones[p.tone] ?? "sky";
    const base = g.color(t, 1);
    const band = g.color(t, 3);
    const mid = g.color("honey", 2);
    const L = 1.3, W = 0.85;
    const flat = (w: number, d: number, y: number, x: number, c: ReturnType<typeof g.color>) =>
      g.at(g.paint(g.plate(g.rect(w, d), 0.03), c), [x, y, 0], [90, 0, 0]);
    return g.merge(
      flat(L, W, 0.015, 0, base),
      flat(0.13, W - 0.1, 0.025, -0.4, band),
      flat(0.13, W - 0.1, 0.025, 0, mid),
      flat(0.13, W - 0.1, 0.025, 0.4, band),
    );
  },
});
