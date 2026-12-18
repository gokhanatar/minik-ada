import { defineRecipe } from "../../packages/geo/src/index";

// Basketball hoop: heavy base, pole, arm reaching forward, backboard, orange rim and net.
export default defineRecipe({
  id: "deco.play.basket_hoop_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["basketball", "hoop", "play", "sport"],
  params: {
    heightU: { min: 30, max: 36, step: 2, default: 32 },
  },
  build(g, p) {
    const H = p.heightU / 16;
    const frame = g.color("sky", 3);
    const board = g.color("pebble", 1);
    const ring = g.color("apricot", 2);
    const base = g.stand(g.paint(g.roundedBox([0.42, 0.14, 0.5], g.P1), frame), [0, 0, -0.06]);
    const pole = g.stand(g.paint(g.cylinder(0.04, 0.04, H - 0.1, g.P1), frame), [0, 0.1, -0.12]);
    const arm = g.lod(1) && g.at(g.paint(g.roundedBox([0.06, 0.06, 0.2], g.P1), frame), [0, H - 0.25, -0.03]);
    const panel = g.at(g.paint(g.roundedBox([0.62, 0.44, 0.05], g.P1), board), [0, H - 0.12, 0.08]);
    const mark = g.lod(0) && g.at(g.paint(g.roundedBox([0.24, 0.18, 0.06], g.P1), ring), [0, H - 0.2, 0.09]);
    const hoopY = H - 0.32;
    const hoop = g.at(g.paint(g.torus(0.12, 0.016), ring), [0, hoopY, 0.24]);
    const net = g.lod(1) && g.stand(g.paint(g.cylinder(0.11, 0.075, 0.16, g.P1), board), [0, hoopY - 0.17, 0.24]);
    const m = g.merge(base, pole, arm, panel, mark, hoop, net);
    return g.markInteraction(m, "shoot", "play", [0, 0, 0.9], 180);
  },
});
