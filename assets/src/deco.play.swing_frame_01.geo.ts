import { defineRecipe } from "../../packages/geo/src/index";

// Swing: wooden frame with two A-shaped legs, top beam, two ropes and a chubby seat.
export default defineRecipe({
  id: "deco.play.swing_frame_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["swing", "play", "wood"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const wood = g.color("clay", 3);
    const beamC = g.color("clay", 2);
    const seatTones = ["coral", "sky", "mint"] as const;
    const seatC = g.color(seatTones[p.tone] ?? "coral", 2);
    const H = 1.65;
    const X = 0.7;
    const splay = 12;
    const leg = g.paint(g.roundedBox([0.08, H / Math.cos((splay * Math.PI) / 180), 0.08], g.P1), wood);
    const dz = Math.tan((splay * Math.PI) / 180) * (H / 2);
    const legs = g.merge(
      g.at(leg, [-X, H / 2, dz], [splay, 0, 0]),
      g.at(leg, [-X, H / 2, -dz], [-splay, 0, 0]),
      g.at(leg, [X, H / 2, dz], [splay, 0, 0]),
      g.at(leg, [X, H / 2, -dz], [-splay, 0, 0]),
    );
    const beam = g.at(g.paint(g.roundedBox([2 * X + 0.2, 0.1, 0.1], g.P1), beamC), [0, H, 0]);
    const ropeL = H - 0.5;
    const rope = g.paint(g.cylinder(0.014, 0.014, ropeL, g.P1), beamC);
    const ropes = g.merge(g.stand(rope, [-0.22, 0.47, 0]), g.stand(rope, [0.22, 0.47, 0]));
    const seat = g.stand(g.paint(g.roundedBox([0.54, 0.06, 0.24], g.P1), seatC), [0, 0.42, 0]);
    const m = g.merge(legs, beam, ropes, seat);
    return g.markInteraction(m, "swing", "play", [0, 0.48, 0], 0);
  },
});
