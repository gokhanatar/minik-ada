import { defineRecipe } from "../../packages/geo/src/index";

// Paper lantern (on the ground): wooden stand, bulging paper body, glowing band in the middle, top cap.
const PAPER = ["coral", "honey", "lilac"] as const;

export default defineRecipe({
  id: "deco.light.paper_lantern_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["lantern", "light", "paper"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
    heightU: { min: 6, max: 9, step: 1, default: 7 },
  },
  build(g, p) {
    const tone = PAPER[p.tone] ?? "coral";
    const paper = g.color(tone, 2);
    const wood = g.color("clay", 4);
    const glow = g.emit("warm");
    const H = p.heightU / 16;
    const foot = g.stand(g.paint(g.cylinder(0.12, 0.13, 0.05, g.P1), wood), [0, 0, 0]);
    const body = g.lathe([
      { p: [0, 0], c: paper },
      { p: [0.13, 0], r: g.P1 },
      { p: [0.18, H * 0.3], r: g.P1, c: glow },
      { p: [0.18, H * 0.6], r: g.P1, c: paper },
      { p: [0.12, H], r: g.P1 },
      [0, H],
    ]);
    const cap = g.stand(g.paint(g.cylinder(0.09, 0.11, 0.05, g.P1), wood), [0, 0.04 + H, 0]);
    let m = g.merge(foot, g.at(body, [0, 0.04, 0]), cap);
    m = g.markLight(m, "lamp", [0, 0.04 + H * 0.45, 0]);
    return m;
  },
});
