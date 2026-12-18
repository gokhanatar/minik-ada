import { defineRecipe, FREE_Q, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Ring: outer diameter 16 U, torus lying flat. Arc angle handle (bend; 15..360) and thickness
// handle; the ends of a partial arc finish chubby with a ball.
export default defineRecipe({
  id: "part.prim.ring_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["ring", "torus", "basic", "primitive"],
  params: {
    arc: { min: 15, max: 360, step: 15, default: 360 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  handles: { arc: "bend", thick: "width" },
  build(g, p) {
    const rox = um(2 * p.qx), roz = um(2 * p.qz);
    const ro = Math.min(rox, roz);
    const r = Math.min(um((p.thick / 2) * (p.qy / 4)), ro * 0.45);
    const R = ro - r;
    const col = g.color("lilac", 2);
    const full = p.arc >= 360;
    const a = (p.arc * Math.PI) / 180;
    let m = g.torus(R, r, p.arc);
    if (!full) {
      const ball = g.sphere(r);
      m = g.merge(m, g.at(ball, [R, 0, 0]), g.at(ball, [R * Math.cos(a), 0, -R * Math.sin(a)]));
    }
    m = g.paint(g.stand(m, [0, 0, 0]), col);
    const socks: PartSocket[] = full
      ? [
          { id: "top", type: "hole", pos: [0, 2 * r, 0], normal: "+y" },
          { id: "bottom", type: "hole", pos: [0, 0, 0], normal: "-y" },
        ]
      : [{ id: "bottom", type: "flat", pos: [R * Math.cos(a / 2), 0, -R * Math.sin(a / 2)], normal: "-y" }];
    const out = withHullSockets(m, socks);
    return rox === roz ? out : g.scale(out, [rox / ro, 1, roz / ro]);
  },
});
