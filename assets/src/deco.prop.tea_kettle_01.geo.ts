import { defineRecipe } from "../../packages/geo/src/index";

// Tea kettle: flattened lathe body, lid and knob, slanted spout, half-ring handle on top.
export default defineRecipe({
  id: "deco.prop.tea_kettle_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["kettle", "tea", "kitchen", "prop"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["coral", "mint", "sky"] as const;
    const main = g.color(tones[p.tone] ?? "coral", 2);
    const lid = g.color(tones[p.tone] ?? "coral", 3);
    const metal = g.color("pebble", 2);
    const body = g.lathe([
      { p: [0, 0], c: main },
      { p: [0.12, 0], r: g.P1 },
      { p: [0.155, 0.08], smooth: true },
      { p: [0.13, 0.16], smooth: true },
      { p: [0.08, 0.19], r: g.P1, c: lid },
      [0, 0.2],
    ]);
    const knob = g.at(g.paint(g.sphere(0.03), lid), [0, 0.215, 0]);
    const spout = g.at(g.paint(g.cylinder(0.022, 0.035, 0.16, g.P1), main), [0.17, 0.12, 0], [0, 0, -55]);
    const handle = g.at(g.paint(g.torus(0.09, 0.018, 180), metal), [0, 0.2, 0], [90, 0, 0]);
    return g.merge(body, knob, spout, handle);
  },
});
