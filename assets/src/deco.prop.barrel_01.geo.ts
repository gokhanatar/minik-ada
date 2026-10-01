import { defineRecipe } from "../../packages/geo/src/index";

// Fıçı: göbekli torna gövde, boyalı iki çember bandı, koyu kapak.
export default defineRecipe({
  id: "deco.prop.barrel_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["barrel", "prop", "wood"],
  params: {
    heightU: { min: 8, max: 11, step: 1, default: 10 },
  },
  sockets: (p) => [{ id: "top", type: "flat", pos: [0, p.heightU / 16, 0], normal: "+y" }],
  build(g, p) {
    const wood = g.color("clay", 2);
    const hoop = g.color("pebble", 3);
    const lid = g.color("clay", 3);
    const H = p.heightU / 16;
    const y = (t: number) => t * H;
    return g.lathe([
      { p: [0, 0], c: wood },
      { p: [0.2, 0], r: g.P1 },
      { p: [0.214, y(0.08)], smooth: true, c: hoop },
      { p: [0.232, y(0.18)], smooth: true, c: wood },
      { p: [0.245, y(0.5)], smooth: true },
      { p: [0.232, y(0.82)], smooth: true, c: hoop },
      { p: [0.214, y(0.92)], smooth: true, c: wood },
      { p: [0.2, H], r: g.P1 },
      { p: [0.15, H], c: lid },
      [0, H],
    ]);
  },
});
