import { defineRecipe } from "../../packages/geo/src/index";

// Kafe sandalyesi: ince metal ayaklar, yuvarlak oturak, iki dikmeli yay sırtlık.
export default defineRecipe({
  id: "deco.seat.cafe_chair_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["chair", "seat", "cafe", "metal"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const metal = g.color("sky", 4);
    const pad = g.color(p.tone ? "coral" : "lagoon", 2);
    const seat = g.stand(g.paint(g.cylinder(0.2, 0.19, 0.08, g.P1), pad), [0, 0.3, 0]);
    const leg = g.paint(g.cylinder(0.025, 0.03, 0.32, g.P1), metal);
    const legs = g.merge(
      g.stand(leg, [0.13, 0, 0.13], [6, 0, -6]),
      g.stand(leg, [-0.13, 0, 0.13], [6, 0, 6]),
      g.stand(leg, [0.13, 0, -0.13], [-6, 0, -6]),
      g.stand(leg, [-0.13, 0, -0.13], [-6, 0, 6]),
    );
    const post = g.paint(g.cylinder(0.025, 0.025, 0.22, g.P1), metal);
    const posts = g.merge(g.stand(post, [-0.13, 0.36, -0.15], [-6, 0, 0]), g.stand(post, [0.13, 0.36, -0.15], [-6, 0, 0]));
    const bow = g.at(g.paint(g.torus(0.13, 0.035, 180), metal), [0, 0.57, -0.17], [90, 0, 0]);
    const m = g.merge(seat, legs, posts, bow);
    return g.markInteraction(m, "seat", "sit", [0, 0.38, 0.02], 0);
  },
});
