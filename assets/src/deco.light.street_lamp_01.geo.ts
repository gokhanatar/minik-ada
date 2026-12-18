import { defineRecipe } from "../../packages/geo/src/index";

// Street lamp: plinth, thin post, roofed lantern head at the top (lit from the glass cell).
export default defineRecipe({
  id: "deco.light.street_lamp_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["streetLamp"],
  tags: ["lamp", "light", "street"],
  params: {
    poleU: { min: 18, max: 26, step: 2, default: 22 },
  },
  build(g, p) {
    const metal = g.color("mint", 4);
    const trim = g.color("mint", 3);
    const glow = g.emit("warm");
    const pole = p.poleU / 16;
    const base = g.stand(g.paint(g.cylinder(0.13, 0.17, 0.12, g.P1), metal), [0, 0, 0]);
    const stem = g.stand(g.paint(g.cylinder(0.045, 0.05, pole, g.P1), metal), [0, 0.1, 0]);
    const top = 0.1 + pole - 0.02;
    const head = g.lathe([
      { p: [0, 0], c: trim },
      { p: [0.11, 0.05], r: g.P1, c: glow },
      { p: [0.125, 0.26], r: g.P1, c: metal },
      { p: [0.2, 0.3], r: g.P1 },
      { p: [0.04, 0.44], r: g.P1 },
      [0, 0.45],
    ]);
    const knob = g.lod(1) && g.stand(g.paint(g.sphere(0.035), trim), [0, top + 0.43, 0]);
    let m = g.merge(base, stem, g.at(head, [0, top, 0]), knob);
    m = g.markLight(m, "lamp", [0, top + 0.16, 0]);
    return m;
  },
});
