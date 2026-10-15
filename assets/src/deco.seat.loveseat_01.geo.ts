import { defineRecipe } from "../../packages/geo/src/index";

// İki kişilik kanepe: geniş minderli oturak, yastıklı sırt, iki kolçak ve kısa ayaklar.
export default defineRecipe({
  id: "deco.seat.loveseat_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["sofa", "seat", "fabric"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["coral", "sky", "mint"] as const;
    const fab = g.color(tones[p.tone] ?? "coral", 2);
    const dark = g.color(tones[p.tone] ?? "coral", 3);
    const wood = g.color("clay", 3);
    const L = 0.95;
    const base = g.stand(g.paint(g.roundedBox([L, 0.18, 0.5], g.P2), dark), [0, 0.1, 0]);
    const cush = g.stand(g.paint(g.roundedBox([L - 0.24, 0.1, 0.44], g.P2), fab), [0, 0.28, 0.02]);
    const back = g.stand(g.paint(g.roundedBox([L, 0.34, 0.12], g.P2), dark), [0, 0.28, -0.19]);
    const arm = g.paint(g.roundedBox([0.12, 0.26, 0.5], g.P2), dark);
    const arms = g.merge(g.stand(arm, [-L / 2 + 0.06, 0.18, 0]), g.stand(arm, [L / 2 - 0.06, 0.18, 0]));
    const foot = g.paint(g.cylinder(0.025, 0.03, 0.1, g.P1), wood);
    const feet = g.merge(g.stand(foot, [-L / 2 + 0.08, 0, 0.18]), g.stand(foot, [L / 2 - 0.08, 0, 0.18]), g.stand(foot, [-L / 2 + 0.08, 0, -0.18]), g.stand(foot, [L / 2 - 0.08, 0, -0.18]));
    const m = g.merge(base, cush, back, arms, feet);
    return g.markInteraction(g.markInteraction(m, "seat_l", "sit", [-L / 4, 0.38, 0.04], 0), "seat_r", "sit", [L / 4, 0.38, 0.04], 0);
  },
});
