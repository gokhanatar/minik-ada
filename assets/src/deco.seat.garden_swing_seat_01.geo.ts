import { defineRecipe } from "../../packages/geo/src/index";

// Garden swing: A-shaped frames on both sides, top beam, a seat with a backrest hanging from ropes.
export default defineRecipe({
  id: "deco.seat.garden_swing_seat_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["swing", "seat", "garden", "wood"],
  params: {
    widthU: { min: 24, max: 30, step: 2, default: 26 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const wood = g.color("clay", 3);
    const seatC = g.color("clay", 2);
    const rope = g.color("honey", 2);
    const H = 1.7;
    const fx = W / 2;
    const leg = g.paint(g.cylinder(0.05, 0.055, 1.78, g.P1), wood);
    const frame = g.merge(
      g.stand(leg, [-fx, 0, 0.3], [-10, 0, 0]),
      g.stand(leg, [-fx, 0, -0.3], [10, 0, 0]),
      g.stand(leg, [fx, 0, 0.3], [-10, 0, 0]),
      g.stand(leg, [fx, 0, -0.3], [10, 0, 0]),
    );
    const beam = g.at(g.paint(g.roundedBox([W + 0.2, 0.1, 0.1], g.P1), wood), [0, H + 0.04, 0]);
    const sw = W - 0.5;
    const seat = g.stand(g.paint(g.roundedBox([sw, 0.08, 0.42], g.P1), seatC), [0, 0.3, 0]);
    const back = g.at(g.paint(g.roundedBox([sw, 0.24, 0.08], g.P1), seatC), [0, 0.55, -0.2], [-10, 0, 0]);
    const rl = H - 0.38;
    const r = g.paint(g.cylinder(0.02, 0.02, rl, g.P1), rope);
    const ropes = g.merge(g.stand(r, [-sw / 2 + 0.05, 0.38, 0]), g.stand(r, [sw / 2 - 0.05, 0.38, 0]));
    let m = g.merge(frame, beam, seat, back, ropes);
    m = g.markInteraction(m, "seat_l", "sit", [-sw / 4, 0.38, 0.04], 0);
    m = g.markInteraction(m, "seat_r", "sit", [sw / 4, 0.38, 0.04], 0);
    return m;
  },
});
