import { boxGridSockets, defineRecipe, FREE_Q, roundRadius, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Wedge: slope piece on a 16 U cube base. Top offset (0 / 25% / 50%) is a variant parameter,
// corner rounding is a handle. No sockets on the sloped face (docs/15 sloped surface rule).
export default defineRecipe({
  id: "part.prim.wedge_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["wedge", "slope", "basic", "primitive"],
  params: {
    apex: { min: 0, max: 2, step: 1, default: 0 },
    round: { min: 0, max: 4, step: 1, default: 0 },
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  handles: { round: "round" },
  build(g, p) {
    const w = um(4 * p.qx), h = um(4 * p.qy), d = um(4 * p.qz);
    const frac = p.apex / 4;
    const rr = roundRadius(p.round, Math.min(w, h, d));
    const bevel = Math.max(g.P1, Math.min(rr, d / 2));
    const m = g.paint(g.wedge([w, h, d], frac, { bevel, round: Math.max(rr, bevel * 1.25) }), g.color("mint", 2));
    const xa = -w / 2 + frac * w;
    const socks: PartSocket[] = [
      ...boxGridSockets(w, h, d, { "+y": null, "+x": null, "-x": null, "+z": null, "-z": null }),
      { id: "s", type: "flat", pos: [xa / 3, h / 3, d / 2], normal: "+z" },
      { id: "n", type: "flat", pos: [xa / 3, h / 3, -d / 2], normal: "-z" },
    ];
    if (p.apex === 0) socks.push({ id: "w", type: "flat", pos: [-w / 2, h / 2, 0], normal: "-x" });
    return withHullSockets(m, socks);
  },
});
