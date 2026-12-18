import { defineRecipe } from "../../packages/geo/src/index";

// Wind chime: post and side arm, round cap on the hanger, tubes of different lengths and a striker in the middle.
export default defineRecipe({
  id: "deco.play.wind_chime_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["windchime", "chime", "play", "music"],
  params: {
    tubes: { min: 3, max: 5, step: 1, default: 5 },
  },
  build(g, p) {
    const wood = g.color("clay", 3);
    const tubeC = g.color("sky", 1);
    const capC = g.color("honey", 2);
    const H = 1.7;
    const foot = g.stand(g.paint(g.roundedBox([0.28, 0.08, 0.28], g.P1), wood), [0, 0, 0]);
    const post = g.stand(g.paint(g.roundedBox([0.08, H, 0.08], g.P1), wood), [0, 0.04, 0]);
    const arm = g.at(g.paint(g.roundedBox([0.46, 0.07, 0.07], g.P1), wood), [0.2, H - 0.05, 0]);
    const cx = 0.32;
    const cap = g.at(g.paint(g.cylinder(0.1, 0.11, 0.04, g.P1), capC), [cx, H - 0.2, 0]);
    const hook = g.lod(0) && g.at(g.paint(g.cylinder(0.01, 0.01, 0.12, g.P1), capC), [cx, H - 0.12, 0]);
    const tubes = [];
    for (let i = 0; i < p.tubes; i++) {
      const a = (i / p.tubes) * Math.PI * 2;
      const len = 0.22 + 0.05 * (i % 3);
      tubes.push(g.at(g.paint(g.cylinder(0.016, 0.016, len, g.P1), tubeC), [cx + Math.cos(a) * 0.07, H - 0.24 - len / 2, Math.sin(a) * 0.07]));
    }
    const clapper = g.lod(1) && g.at(g.paint(g.sphere(0.03), capC), [cx, H - 0.38, 0]);
    const m = g.merge(foot, post, arm, cap, hook, ...tubes, clapper);
    return g.markInteraction(m, "ring", "use", [cx, 0, 0.4], 180);
  },
});
