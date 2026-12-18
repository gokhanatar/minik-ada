import { defineRecipe } from "../../packages/geo/src/index";

// Paper lantern on a hook: thin metal shepherd's hook with a round paper lantern hanging from its tip.
const PAPER = ["coral", "honey", "lilac"] as const;

export default defineRecipe({
  id: "deco.light.hook_paper_lantern_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["lantern", "light", "paper", "hook"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 1 },
    poleU: { min: 20, max: 26, step: 2, default: 22 },
  },
  build(g, p) {
    const metal = g.color("mint", 4);
    const tone = PAPER[p.tone] ?? "honey";
    const paper = g.color(tone, 2);
    const glow = g.emit("warm");
    const H = p.poleU / 16;
    const R = 0.16;
    const foot = g.stand(g.paint(g.cylinder(0.08, 0.1, 0.08, g.P1), metal), [0, 0, 0]);
    const pole = g.stand(g.paint(g.cylinder(0.025, 0.03, H, g.P1), metal), [0, 0.06, 0]);
    const top = 0.06 + H;
    const hook = g.at(g.paint(g.torus(R, 0.025, 180), metal), [R, top, 0], [90, 0, 0]);
    const string = g.stand(g.paint(g.cylinder(0.012, 0.012, 0.12, g.P1), metal), [2 * R, top - 0.12, 0]);
    const ball = g.lathe([
      { p: [0, 0], c: paper },
      { p: [0.08, 0.01], r: g.P1 },
      { p: [0.15, 0.1], r: g.P1, c: glow },
      { p: [0.15, 0.2], r: g.P1, c: paper },
      { p: [0.08, 0.29], r: g.P1 },
      [0, 0.3],
    ]);
    const ly = top - 0.12 - 0.3;
    let m = g.merge(foot, pole, hook, string, g.at(ball, [2 * R, ly, 0]));
    m = g.markLight(m, "lamp", [2 * R, ly + 0.15, 0]);
    return m;
  },
});
