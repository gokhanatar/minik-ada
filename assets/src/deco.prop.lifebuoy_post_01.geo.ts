import { defineRecipe } from "../../packages/geo/src/index";

// Lifebuoy post: short wooden post with a four-segment coral-and-white ring hanging from it.
export default defineRecipe({
  id: "deco.prop.lifebuoy_post_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["lifebuoy", "post", "beach", "tropical", "prop"],
  params: {
    heightU: { min: 18, max: 22, step: 2, default: 20 },
  },
  build(g, p) {
    const H = p.heightU / 16;
    const wood = g.color("clay", 3);
    const red = g.color("coral", 2);
    const white = g.color("pebble", 1);
    const post = g.stand(g.paint(g.roundedBox([0.09, H, 0.09], g.P1), wood), [0, 0, 0]);
    const peg = g.lod(1) && g.at(g.paint(g.roundedBox([0.06, 0.06, 0.12], g.P1), wood), [0, H - 0.2, 0.08]);
    const R = 0.17;
    const quarters = [0, 1, 2, 3].map((i) => g.paint(g.torus(R, 0.05, 90), i % 2 ? white : red));
    const ring = g.merge(...quarters.map((q, i) => g.rotate(q, [0, i * 90 + 45, 0])));
    const buoy = g.at(ring, [0, H - 0.2 - R + 0.03, 0.12], [90, 0, 0]);
    return g.merge(post, peg, buoy);
  },
});
