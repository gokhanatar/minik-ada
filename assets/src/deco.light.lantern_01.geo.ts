import { defineRecipe } from "../../packages/geo/src/index";

// Lantern: lathe body (base, glowing glass, pointed roof), half-ring handle on top.
export default defineRecipe({
  id: "deco.light.lantern_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["lantern", "light"],
  params: {
    handle: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const metal = g.color("lavender", 4);
    const roof = g.color("lavender", 3);
    const glow = g.emit("warm");
    const body = g.lathe([
      { p: [0, 0], c: metal },
      { p: [0.12, 0], r: g.P1 },
      { p: [0.12, 0.05], r: g.P1 },
      { p: [0.095, 0.065], r: g.P1, c: glow },
      { p: [0.1, 0.24], r: g.P1, c: metal },
      { p: [0.15, 0.26], r: g.P1, c: roof },
      { p: [0.04, 0.33], r: g.P1 },
      [0, 0.335],
    ]);
    const handle =
      p.handle && g.lod(1) ? g.at(g.paint(g.torus(0.09, 0.03, 180), metal), [0, 0.29, 0], [90, 45, 0]) : null;
    let m = g.merge(body, handle);
    m = g.markLight(m, "flame", [0, 0.15, 0]);
    return m;
  },
});
