import { defineRecipe } from "../../packages/geo/src/index";

// Box hedge (cell-drawn): a chubby, clipped green block filling the cell with a lighter cushion on top.
export default defineRecipe({
  id: "deco.fence.box_hedge_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  proportions: ["bush"],
  tags: ["hedge", "plant", "line", "cell", "hedge_box"],
  params: {
    heightU: { min: 9, max: 13, step: 1, default: 11 },
  },
  build(g, p) {
    const H = p.heightU / 16;
    const body = g.stand(g.paint(g.roundedBox([1, H - 0.04, 1], g.P2), g.color("grass", 3)), [0, 0, 0]);
    const top = g.lod(0) && g.stand(g.paint(g.roundedBox([0.9, 0.08, 0.9], g.P1), g.color("grass", 2)), [0, H - 0.08, 0]);
    return g.merge(body, top);
  },
});
