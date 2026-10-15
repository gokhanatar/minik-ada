import { defineRecipe } from "../../packages/geo/src/index";

// Yüksek sırtlı sandalye: ahşap çerçeve, minderli oturak, uzun sırt ve dört ayak.
export default defineRecipe({
  id: "deco.seat.high_back_chair_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["chair", "seat", "wood"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["sky", "coral", "mint"] as const;
    const wood = g.color("clay", 3);
    const cushion = g.color(tones[p.tone] ?? "sky", 2);
    const leg = g.paint(g.cylinder(0.025, 0.03, 0.3, g.P1), wood);
    const legs = g.merge(g.stand(leg, [-0.14, 0, 0.14]), g.stand(leg, [0.14, 0, 0.14]), g.stand(leg, [-0.14, 0, -0.14]), g.stand(leg, [0.14, 0, -0.14]));
    const seat = g.stand(g.paint(g.roundedBox([0.38, 0.07, 0.38], g.P1), cushion), [0, 0.3, 0]);
    const post = g.paint(g.roundedBox([0.04, 0.5, 0.04], g.P1), wood);
    const rail = g.paint(g.roundedBox([0.38, 0.08, 0.04], g.P1), wood);
    const back = g.merge(g.stand(post, [-0.17, 0.3, -0.17]), g.stand(post, [0.17, 0.3, -0.17]), g.stand(rail, [0, 0.62, -0.17]), g.lod(1) && g.stand(rail, [0, 0.46, -0.17]));
    const m = g.merge(legs, seat, back);
    return g.markInteraction(m, "seat", "sit", [0, 0.38, 0.02], 0);
  },
});
