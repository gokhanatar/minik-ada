import { defineRecipe } from "../../packages/geo/src/index";

// Şezlong: alçak ahşap çerçeve, uzun minderli oturak, geriye yatık minderli sırtlık.
export default defineRecipe({
  id: "deco.seat.deck_lounger_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["lounger", "seat", "beach", "wood"],
  params: {
    recline: { min: 40, max: 60, step: 10, default: 50 },
  },
  build(g, p) {
    const wood = g.color("clay", 2);
    const pad = g.color("sky", 2);
    const frame = g.stand(g.paint(g.roundedBox([0.56, 0.08, 1.2], g.P1), wood), [0, 0.2, 0.05]);
    const seatPad = g.stand(g.paint(g.roundedBox([0.5, 0.08, 0.86], g.P1), pad), [0, 0.27, 0.2]);
    const back = g.stand(g.paint(g.roundedBox([0.5, 0.08, 0.6], g.P1), pad), [0, 0.27, -0.4], [p.recline, 0, 0]);
    const leg = g.paint(g.roundedBox([0.08, 0.2, 0.08], g.P1), wood);
    const legs = g.merge(
      g.stand(leg, [-0.22, 0, 0.58]),
      g.stand(leg, [0.22, 0, 0.58]),
      g.stand(leg, [-0.22, 0, -0.48]),
      g.stand(leg, [0.22, 0, -0.48]),
    );
    let m = g.merge(frame, seatPad, back, legs);
    m = g.markInteraction(m, "seat", "sit", [0, 0.35, 0.05], 0);
    m = g.markInteraction(m, "nap", "sleep", [0, 0.35, 0.2], 0);
    return m;
  },
});
