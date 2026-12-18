import { defineRecipe } from "../../packages/geo/src/index";

// Twin-arm street lamp: plinth, post, horizontal arm, glowing lanterns hanging at both ends, finial on top.
export default defineRecipe({
  id: "deco.light.twin_street_lamp_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["streetLamp"],
  tags: ["lamp", "light", "street"],
  params: {
    poleU: { min: 24, max: 28, step: 2, default: 26 },
    armU: { min: 10, max: 14, step: 2, default: 12 },
  },
  build(g, p) {
    const metal = g.color("sky", 4);
    const trim = g.color("sky", 3);
    const glow = g.emit("warm");
    const pole = p.poleU / 16;
    const arm = p.armU / 16;
    const base = g.stand(g.paint(g.cylinder(0.12, 0.16, 0.14, g.P1), metal), [0, 0, 0]);
    const stem = g.stand(g.paint(g.cylinder(0.045, 0.055, pole, g.P1), metal), [0, 0.12, 0]);
    const top = 0.12 + pole;
    const bar = g.at(g.paint(g.roundedBox([arm * 2, 0.08, 0.08], g.P1), trim), [0, top - 0.06, 0]);
    const head = g.lathe([
      { p: [0, 0], c: trim },
      { p: [0.08, 0.02], r: g.P1, c: glow },
      { p: [0.09, 0.17], r: g.P1, c: metal },
      { p: [0.13, 0.19], r: g.P1 },
      { p: [0.03, 0.27], r: g.P1 },
      [0, 0.28],
    ]);
    const hy = top - 0.1 - 0.28;
    const heads = g.merge(g.at(head, [-arm + 0.06, hy, 0]), g.at(head, [arm - 0.06, hy, 0]));
    const knob = g.stand(g.paint(g.sphere(0.06), trim), [0, top - 0.02, 0]);
    let m = g.merge(base, stem, bar, heads, knob);
    m = g.markLight(m, "lamp_l", [-arm + 0.06, hy + 0.1, 0]);
    m = g.markLight(m, "lamp_r", [arm - 0.06, hy + 0.1, 0]);
    return m;
  },
});
