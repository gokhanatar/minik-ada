import { defineRecipe } from "../../packages/geo/src/index";

// Telescope: tripod stand, round head, chubby tube tilted toward the sky, front lens ring and eyepiece.
export default defineRecipe({
  id: "deco.play.telescope_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["telescope", "look", "star", "forest"],
  params: {
    angle: { min: 20, max: 40, step: 10, default: 30 },
  },
  build(g, p) {
    const leg = g.color("clay", 3);
    const tubeC = g.color("lavender", 2);
    const trim = g.color("honey", 2);
    const hy = 0.95;
    const splay = 16;
    const legL = hy / Math.cos((splay * Math.PI) / 180);
    const legM = g.paint(g.roundedBox([0.05, legL, 0.05], g.P1), leg);
    const off = Math.tan((splay * Math.PI) / 180) * (hy / 2);
    const legs = g.merge(
      ...[0, 120, 240].map((yaw) => g.rotate(g.at(legM, [0, hy / 2, off], [splay, 0, 0]), [0, yaw, 0])),
    );
    const head = g.at(g.paint(g.sphere(0.06), trim), [0, hy, 0]);
    const a = p.angle;
    const tube = g.paint(g.cylinder(0.06, 0.05, 0.62, g.P1), tubeC);
    const lens = g.lod(1) && g.at(g.paint(g.cylinder(0.075, 0.075, 0.07, g.P1), trim), [0, 0.3, 0]);
    const eye = g.lod(0) && g.at(g.paint(g.cylinder(0.025, 0.025, 0.08, g.P1), trim), [0, -0.33, 0]);
    const scope = g.at(g.merge(tube, lens, eye), [0, hy + 0.06, 0], [90 - a, 0, 0]);
    const rad = (a * Math.PI) / 180;
    const ez = -Math.cos(rad) * 0.35;
    const ey = hy + 0.06 - Math.sin(rad) * 0.35;
    const m = g.merge(legs, head, scope);
    return g.markInteraction(m, "peek", "look", [0, ey, ez], 0);
  },
});
