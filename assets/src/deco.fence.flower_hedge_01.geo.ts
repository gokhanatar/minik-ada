import { defineRecipe } from "../../packages/geo/src/index";

// Flowering hedge (cell-drawn): a chubby green block filling the cell, large pastel flowers on its surface.
export default defineRecipe({
  id: "deco.fence.flower_hedge_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  proportions: ["bush"],
  tags: ["hedge", "plant", "flower", "line", "cell", "hedge_flower"],
  params: {
    heightU: { min: 9, max: 13, step: 1, default: 11 },
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const H = p.heightU / 16;
    const bloom = g.color((["coral", "lilac", "honey"] as const)[p.tone] ?? "coral", 2);
    const body = g.stand(g.paint(g.roundedBox([1, H, 1], g.P2), g.color("grass", 2)), [0, 0, 0]);
    let flowers = null;
    if (g.lod(0)) {
      const f = g.paint(g.scale(g.sphere(0.06), [1, 0.6, 1]), bloom);
      flowers = g.merge(g.at(f, [-0.22, H, 0.18]), g.at(f, [0.24, H, -0.16]));
    }
    return g.merge(body, flowers);
  },
});
