import { defineRecipe, faceCenterSockets, FREE_Q, um, withHullSockets } from "../../packages/geo/src/index";

// Capsule: diameter 16 U, length 32 U (2 cells). No handles; length and diameter change with the axis scale.
export default defineRecipe({
  id: "part.prim.capsule_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["capsule", "basic", "primitive"],
  params: {
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  build(g, p) {
    const rx = um(2 * p.qx), rz = um(2 * p.qz);
    const r = Math.min(rx, rz);
    const H = Math.max(um(8 * p.qy), 2 * r);
    const m = g.paint(g.stand(g.capsule(r, H), [0, 0, 0]), g.color("grass", 2));
    const socks = faceCenterSockets(m, { "+y": "flat", "-y": "flat", "+x": "flat", "-x": "flat", "+z": "flat", "-z": "flat" });
    const out = withHullSockets(m, socks);
    return rx === rz ? out : g.scale(out, [rx / r, 1, rz / r]);
  },
});
