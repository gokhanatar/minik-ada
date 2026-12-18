import { boxGridSockets, DEG, defineRecipe, FREE_Q, keepHullSockets, roundRadius, um, withSockets } from "../../packages/geo/src/index";

// Panel: 16 x 16 x 4 U slab. The "bend" handle bends the panel
// lengthwise into an arc (clamped to the largest angle allowed by the
// thickness); once bent, sockets that leave the box surface are dropped.
export default defineRecipe({
  id: "part.prim.panel_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["panel", "basic", "primitive"],
  params: {
    round: { min: 0, max: 4, step: 1, default: 0 },
    bend: { min: 0, max: 90, step: 15, default: 0 },
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  handles: { round: "round", bend: "bend" },
  build(g, p) {
    const w = um(4 * p.qx), h = um(4 * p.qy), t = um(p.qz);
    const flat = g.stand(g.paint(g.roundedBox([w, h, t], roundRadius(p.round, Math.min(w, h, t))), g.color("sky", 2)), [0, 0, 0]);
    const marked = withSockets(flat, boxGridSockets(w, h, t, { "+x": "edge", "-x": "edge", "+y": "edge", "-y": "edge" }));
    // the radius must stay larger than half the thickness: the angle is rounded down to a 15 degree step
    const maxBend = Math.floor(w / (t / 2 + 0.02) / DEG / 15) * 15;
    return keepHullSockets(g.bend(marked, Math.min(p.bend, maxBend), { axis: "x", toward: "z" }));
  },
});
