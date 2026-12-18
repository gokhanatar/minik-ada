import { defineRecipe } from "../../packages/geo/src/index";

// Oval mat: flat elliptical mat with a darker inner ellipse on top.
export default defineRecipe({
  id: "deco.rug.oval_mat_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "mat", "oval", "door"],
  params: {
    sizeU: { min: 12, max: 14, step: 1, default: 13 },
  },
  build(g, p) {
    const R = p.sizeU / 32;
    const outer = g.color("clay", 2);
    const inner = g.color("clay", 3);
    const disc = (r: number, y0: number, y1: number) =>
      g.lathe([
        [0, y0],
        { p: [r, y0], r: g.P1 },
        { p: [r, y1], r: g.P1 },
        [0, y1],
      ]);
    const base = g.scale(g.paint(disc(R, 0, 0.028), outer), [1, 1, 0.62]);
    const top = g.scale(g.paint(disc(R * 0.72, 0.01, 0.038), inner), [1, 1, 0.58]);
    return g.merge(base, top);
  },
});
