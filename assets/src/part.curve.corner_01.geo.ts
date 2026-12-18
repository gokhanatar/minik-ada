import { defineRecipe, FREE_Q, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Rounded corner (quarter cylinder): two flat faces and one rounded face; radius has a handle,
// height follows the axis scale. Single chamfered extrusion.
export default defineRecipe({
  id: "part.curve.corner_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["corner", "curved", "quarter"],
  params: {
    radius: { min: 8, max: 64, step: 8, default: 16 },
    qy: FREE_Q,
  },
  handles: { radius: "width" },
  build(g, p) {
    const R = um(p.radius), h = um(4 * p.qy);
    const body = g.extrude([[0, 0], ...g.arcPath([0, 0], R, 0, 90)], h, { bevel: g.P1 });
    const m = g.stand(g.paint(g.rotate(body, [-90, 0, 0]), g.color("mint", 2)), [0, 0, 0]);
    const c = (4 * R) / (3 * Math.PI);
    const socks: PartSocket[] = [
      { id: "top", type: "flat", pos: [c, h, -c], normal: "+y" },
      { id: "bottom", type: "flat", pos: [c, 0, -c], normal: "-y" },
      { id: "s", type: "flat", pos: [R / 2, h / 2, 0], normal: "+z" },
      { id: "w", type: "flat", pos: [0, h / 2, -R / 2], normal: "-x" },
    ];
    return withHullSockets(m, socks);
  },
});
