import { defineRecipe } from "../../packages/geo/src/index";

// Dry leaf ground: round orange leaf carpet spread on the ground with a crimson leaf patch on top (Harvest Festival).
export default defineRecipe({
  id: "deco.event.leafrug_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["rug", "leaf", "ground", "harvest", "autumn"],
  params: {
    sizeU: { min: 14, max: 16, step: 2, default: 16 },
  },
  build(g, p) {
    const R = p.sizeU / 32;
    const leaf = g.color("apricot", 2);
    const red = g.color("coral", 2);
    const rug = g.paint(
      g.lathe([
        [0, 0],
        { p: [R, 0], r: g.P1 },
        { p: [R, 0.04], r: g.P1 },
        [0, 0.04],
      ]),
      leaf,
    );
    const patch = g.lod(1)
      ? g.paint(
          g.lathe([
            [0, 0.03],
            { p: [R * 0.4, 0.03], r: g.P1 },
            { p: [R * 0.4, 0.06], r: g.P1 },
            [0, 0.06],
          ]),
          red,
        )
      : null;
    return g.merge(rug, patch && g.at(patch, [R * 0.25, 0, -R * 0.2]));
  },
});
