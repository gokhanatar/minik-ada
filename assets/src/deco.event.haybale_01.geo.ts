import { defineRecipe } from "../../packages/geo/src/index";

// Hay bale: yellow block with soft corners, two dark binding twines (Harvest Festival; can be sat on).
export default defineRecipe({
  id: "deco.event.haybale_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["haybale", "harvest", "autumn", "seat"],
  params: {
    lengthU: { min: 10, max: 14, step: 2, default: 12 },
  },
  sockets: () => [{ id: "top", type: "flat", pos: [0, 0.4, 0], normal: "+y" }],
  build(g, p) {
    const L = p.lengthU / 16;
    const hay = g.color("honey", 2);
    const rope = g.color("clay", 3);
    const bale = g.stand(g.paint(g.roundedBox([L, 0.4, 0.5], g.P2), hay), [0, 0, 0]);
    const band = g.paint(g.roundedBox([0.06, 0.42, 0.52], g.P1), rope);
    const bands = g.lod(1) ? g.merge(g.stand(band, [-L / 4, 0, 0]), g.stand(band, [L / 4, 0, 0])) : null;
    return g.merge(bale, bands);
  },
});
