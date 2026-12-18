import { defineRecipe } from "../../packages/geo/src/index";

// Autumn tree: trunk flaring at the base, lumpy orange crown, small crimson crown ball (Harvest Festival).
export default defineRecipe({
  id: "deco.event.autumntree_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["treeSmall"],
  tags: ["tree", "plant", "harvest", "autumn"],
  params: {
    heightU: { min: 26, max: 34, step: 2, default: 30 },
  },
  build(g, p) {
    const bark = g.color("clay", 3);
    const leaf = g.color("apricot", 2);
    const leafRed = g.color("coral", 2);
    const H = p.heightU / 16;
    const crownR = 0.6;
    const crownY = H - crownR * 0.86;
    const trunk = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.17, 0], r: g.P1 },
        { p: [0.1, 0.12], smooth: true },
        { p: [0.085, crownY * 0.6], smooth: true },
        [0.075, crownY],
        [0, crownY],
      ]),
      bark,
    );
    const crown = g.at(g.paint(g.asym(g.lumpy(g.scale(g.sphere(crownR), [1, 0.86, 1]), 0.05, 2.4)), leaf), [0, crownY, 0]);
    const blob = g.lod(1) ? g.at(g.paint(g.lumpy(g.sphere(0.24), 0.025, 4), leafRed), [0.46, crownY - 0.28, 0.2]) : null;
    return g.merge(trunk, crown, blob);
  },
});
