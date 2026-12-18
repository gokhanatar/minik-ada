import { boxGridSockets, defineRecipe, FREE_Q, roundRadius, um, withSockets } from "../../packages/geo/src/index";

// Block: chamfered cube (1 cell = 16 U). Corner rounding handle; the axis scale is a recipe
// parameter (quarter step), the chamfer is not stretched but regenerated.
export default defineRecipe({
  id: "part.prim.block_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["block", "basic", "primitive"],
  params: {
    round: { min: 0, max: 4, step: 1, default: 1 },
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  handles: { round: "round" },
  build(g, p) {
    const w = um(4 * p.qx), h = um(4 * p.qy), d = um(4 * p.qz);
    const m = g.stand(g.paint(g.roundedBox([w, h, d], roundRadius(p.round, Math.min(w, h, d))), g.color("coral", 2)), [0, 0, 0]);
    return withSockets(m, boxGridSockets(w, h, d));
  },
});
