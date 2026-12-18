import { defineRecipe } from "../../packages/geo/src/index";

// Round braided rug: flat disc in the middle with two flattened braided rings around it (thin, lying on the ground).
export default defineRecipe({
  id: "deco.rug.round_braid_rug_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "round", "braided", "cozy"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const center = g.color("honey", 2);
    const ring1 = g.color(p.tone ? "lilac" : "coral", 2);
    const ring2 = g.color("honey", 3);
    const disc = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.24, 0], r: g.P1 },
        { p: [0.24, 0.03], r: g.P1 },
        [0, 0.03],
      ]),
      center,
    );
    const braid = (R: number) => g.scale(g.torus(R, 0.045), [1, 0.4, 1]);
    const r1 = g.at(g.paint(braid(0.28), ring1), [0, 0.018, 0]);
    const r2 = g.at(g.paint(braid(0.37), ring2), [0, 0.018, 0]);
    return g.merge(disc, r1, r2);
  },
});
