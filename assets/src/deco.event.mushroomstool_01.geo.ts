import { defineRecipe } from "../../packages/geo/src/index";

// Mushroom stool: thick cream stem, flat-topped red cap with spots; can be sat on (Harvest Festival).
export default defineRecipe({
  id: "deco.event.mushroomstool_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["mushroom", "stool", "harvest", "autumn", "seat"],
  params: {
    heightU: { min: 5, max: 7, step: 1, default: 6 },
  },
  sockets: (p) => [{ id: "top", type: "flat", pos: [0, p.heightU / 16 + 0.08, 0], normal: "+y" }],
  build(g, p) {
    const H = p.heightU / 16;
    const stemC = g.color("honey", 1);
    const cap = g.color("coral", 3);
    const dot = g.color("honey", 2);
    const stem = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.13, 0], r: g.P1 },
        { p: [0.1, H * 0.5], smooth: true },
        [0.11, H],
        [0, H],
      ]),
      stemC,
    );
    const top = g.paint(
      g.lathe([
        [0, H - 0.02],
        { p: [0.24, H - 0.01], r: g.P1 },
        { p: [0.22, H + 0.08], r: g.P2 },
        [0, H + 0.09],
      ]),
      cap,
    );
    const spot = g.paint(g.scale(g.sphere(0.035), [1, 0.4, 1]), dot);
    const spots = g.lod(1) ? g.merge(g.at(spot, [0.1, H + 0.085, 0.04]), g.at(spot, [-0.08, H + 0.085, -0.07])) : null;
    return g.merge(stem, top, spots);
  },
});
