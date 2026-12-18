import { defineRecipe } from "../../packages/geo/src/index";

// Seesaw: chubby central pivot, long tilted board, handles and cushions at the ends.
export default defineRecipe({
  id: "deco.play.seesaw_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["seesaw", "play"],
  params: {
    tilt: { min: 0, max: 2, step: 1, default: 1 },
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const base = g.color("pebble", 3);
    const plankC = g.color(p.tone ? "sky" : "honey", 2);
    const padC = g.color("coral", 2);
    const L = 1.8;
    const py = 0.36;
    const ang = 4 + p.tilt * 4;
    const pivot = g.stand(g.paint(g.cylinder(0.07, 0.17, py - 0.04, g.P1), base), [0, 0, 0]);
    const axle = g.lod(1) && g.at(g.paint(g.cylinder(0.05, 0.05, 0.3, g.P1), base), [0, py - 0.02, 0], [90, 0, 0]);
    const plank = g.paint(g.roundedBox([L, 0.06, 0.24], g.P1), plankC);
    const handle = g.paint(g.roundedBox([0.05, 0.2, 0.05], g.P1), base);
    const bar = g.paint(g.roundedBox([0.05, 0.05, 0.26], g.P1), base);
    const pad = g.paint(g.roundedBox([0.26, 0.05, 0.22], g.P1), padC);
    const ends = [-1, 1].map((s) =>
      g.merge(g.at(handle, [s * (L / 2 - 0.36), 0.13, 0]), g.lod(1) && g.at(bar, [s * (L / 2 - 0.36), 0.23, 0]), g.at(pad, [s * (L / 2 - 0.16), 0.05, 0])),
    );
    const board = g.at(g.merge(plank, ...ends), [0, py + 0.03, 0], [0, 0, ang]);
    let m = g.merge(pivot, axle, board);
    const rad = (ang * Math.PI) / 180;
    const ex = (L / 2 - 0.16) * Math.cos(rad);
    const ey = (L / 2 - 0.16) * Math.sin(rad);
    m = g.markInteraction(m, "end_l", "play", [-ex, py + 0.1 - ey, 0], 90);
    m = g.markInteraction(m, "end_r", "play", [ex, py + 0.1 + ey, 0], -90);
    return m;
  },
});
