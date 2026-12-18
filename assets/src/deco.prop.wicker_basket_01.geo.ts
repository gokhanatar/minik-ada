import { defineRecipe } from "../../packages/geo/src/index";

// Wicker basket: chubby basket with woven bands in honey tones, optional half-ring handle.
export default defineRecipe({
  id: "deco.prop.wicker_basket_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["basket", "wicker", "prop"],
  params: {
    handle: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const light = g.color("honey", 2);
    const dark = g.color("honey", 3);
    const inside = g.color("honey", 4);
    const body = g.lathe([
      { p: [0, 0], c: dark },
      { p: [0.13, 0], r: g.P1 },
      { p: [0.17, 0.08], smooth: true, c: light },
      { p: [0.19, 0.2], r: g.P1, c: dark },
      { p: [0.16, 0.2], r: g.P1, c: inside },
      [0, 0.17],
    ]);
    const handle = p.handle && g.lod(1) ? g.at(g.paint(g.torus(0.16, 0.02, 180), dark), [0, 0.19, 0], [90, 0, 0]) : null;
    return g.merge(body, handle);
  },
});
