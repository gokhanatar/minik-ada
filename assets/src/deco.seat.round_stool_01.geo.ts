import { defineRecipe } from "../../packages/geo/src/index";

// Stool: round chubby seat, three splayed legs, a ring tying the legs together.
export default defineRecipe({
  id: "deco.seat.round_stool_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["stool", "seat", "wood"],
  params: {
    legs: { min: 3, max: 4, step: 1, default: 3 },
  },
  build(g, p) {
    const top = g.color("honey", 2);
    const wood = g.color("clay", 3);
    const seat = g.stand(g.paint(g.cylinder(0.17, 0.16, 0.08, g.P1), top), [0, 0.3, 0]);
    const leg = g.stand(g.paint(g.cylinder(0.03, 0.035, 0.32, g.P1), wood), [0.12, 0, 0], [0, 0, 8]);
    const legs = g.radial(leg, p.legs, 30);
    const ring = g.lod(1) && g.at(g.paint(g.torus(0.13, 0.02, 360), wood), [0, 0.12, 0]);
    const m = g.merge(seat, legs, ring);
    return g.markInteraction(m, "seat", "sit", [0, 0.38, 0], 0);
  },
});
