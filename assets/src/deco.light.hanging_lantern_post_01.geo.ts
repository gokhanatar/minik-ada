import { defineRecipe } from "../../packages/geo/src/index";

// Hanging lantern post: wooden post, side arm with a brace, lantern hanging from the arm on a chain.
export default defineRecipe({
  id: "deco.light.hanging_lantern_post_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["lantern", "light", "post", "hanging"],
  params: {
    postU: { min: 26, max: 32, step: 2, default: 28 },
  },
  build(g, p) {
    const wood = g.color("clay", 3);
    const metal = g.color("pebble", 4);
    const glow = g.emit("warm");
    const H = p.postU / 16;
    const post = g.stand(g.paint(g.roundedBox([0.12, H, 0.12], g.P1), wood), [0, 0, 0]);
    const foot = g.stand(g.paint(g.roundedBox([0.24, 0.1, 0.24], g.P1), wood), [0, 0, 0]);
    const arm = g.at(g.paint(g.roundedBox([0.6, 0.09, 0.09], g.P1), wood), [0.3, H - 0.1, 0]);
    const brace = g.lod(1) && g.at(g.paint(g.roundedBox([0.3, 0.08, 0.08], g.P1), wood), [0.12, H - 0.25, 0], [0, 0, 45]);
    const chain = g.stand(g.paint(g.cylinder(0.015, 0.015, 0.14, g.P1), metal), [0.5, H - 0.29, 0]);
    const lantern = g.lathe([
      { p: [0, 0], c: metal },
      { p: [0.09, 0], r: g.P1 },
      { p: [0.09, 0.05], r: g.P1 },
      { p: [0.075, 0.06], r: g.P1, c: glow },
      { p: [0.08, 0.2], r: g.P1, c: metal },
      { p: [0.12, 0.22], r: g.P1 },
      { p: [0.03, 0.28], r: g.P1 },
      [0, 0.285],
    ]);
    const ly = H - 0.29 - 0.27;
    let m = g.merge(post, foot, arm, brace, chain, g.at(lantern, [0.5, ly, 0]));
    m = g.markLight(m, "lamp", [0.5, ly + 0.13, 0]);
    return m;
  },
});
