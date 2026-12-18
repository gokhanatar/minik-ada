import { defineRecipe } from "../../packages/geo/src/index";

// Balance beam: long log raised off the ground, two wooden legs and steps at the ends.
export default defineRecipe({
  id: "deco.play.balance_beam_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["balance", "play", "beam"],
  params: {
    lengthU: { min: 24, max: 32, step: 2, default: 28 },
  },
  build(g, p) {
    const L = p.lengthU / 16;
    const wood = g.color("clay", 3);
    const beamC = g.color("honey", 2);
    const beam = g.at(g.paint(g.cylinder(0.07, 0.07, L, g.P1), beamC), [0, 0.3, 0], [0, 0, 90]);
    const leg = g.paint(g.roundedBox([0.1, 0.26, 0.2], g.P1), wood);
    const legs = g.merge(g.stand(leg, [-L / 2 + 0.2, 0, 0]), g.stand(leg, [L / 2 - 0.2, 0, 0]), g.lod(1) && g.stand(leg, [0, 0, 0]));
    const step = g.paint(g.roundedBox([0.2, 0.1, 0.26], g.P1), g.color("coral", 2));
    const steps = g.merge(g.stand(step, [-L / 2 - 0.1, 0, 0]), g.stand(step, [L / 2 + 0.1, 0, 0]));
    const m = g.merge(beam, legs, steps);
    return g.markInteraction(g.markInteraction(m, "end_l", "play", [-L / 2 - 0.1, 0.1, 0], 90), "end_r", "play", [L / 2 + 0.1, 0.1, 0], -90);
  },
});
