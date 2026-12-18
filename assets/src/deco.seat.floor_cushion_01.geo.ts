import { defineRecipe } from "../../packages/geo/src/index";

// Floor cushion: two chubby square cushions stacked, tassels at the corners.
export default defineRecipe({
  id: "deco.seat.floor_cushion_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["cushion", "seat", "fabric"],
  params: {
    tassels: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const lower = g.color("lilac", 3);
    const upper = g.color("lilac", 2);
    const tassel = g.color("honey", 2);
    const bottom = g.stand(g.paint(g.superellipsoid([0.3, 0.09, 0.3], 0.5, 0.5), lower), [0, 0, 0]);
    const top = g.stand(g.paint(g.superellipsoid([0.26, 0.075, 0.26], 0.5, 0.5), upper), [0, 0.15, 0]);
    let corners = null;
    if (p.tassels && g.lod(0)) {
      const t = g.paint(g.sphere(0.03), tassel);
      corners = g.merge(g.at(t, [0.27, 0.09, 0.27]), g.at(t, [-0.27, 0.09, 0.27]), g.at(t, [0.27, 0.09, -0.27]), g.at(t, [-0.27, 0.09, -0.27]));
    }
    const m = g.merge(bottom, top, corners);
    return g.markInteraction(m, "seat", "sit", [0, 0.3, 0], 0);
  },
});
