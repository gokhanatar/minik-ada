import { DEG, defineRecipe, FREE_Q, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Curved panel: a slab with handles for arc angle (bend), radius and thickness; height follows the
// axis scale. Single chamfered extrusion of a ring sector. Arc length (angle x radius) is at most
// 192 U; if it is exceeded, the angle is pulled down (docs/14 §3.6 B).
export default defineRecipe({
  id: "part.curve.panel_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["panel", "curved", "arc"],
  params: {
    arc: { min: 15, max: 180, step: 15, default: 90 },
    radius: { min: 8, max: 64, step: 8, default: 16 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
    qy: FREE_Q,
  },
  handles: { arc: "bend", radius: "width", thick: "width" },
  build(g, p) {
    const R = um(p.radius), t = um(p.thick), h = um(4 * p.qy);
    const arc = Math.min(p.arc, Math.floor(um(192) / R / DEG / 15) * 15);
    const a0 = 90 - arc / 2, a1 = 90 + arc / 2;
    const ro = R + t / 2, ri = R - t / 2;
    const outline = [...g.arcPath([0, 0], ro, a0, a1), ...g.arcPath([0, 0], ri, a1, a0)];
    // outline plane is XY; a -90 degree x rotation maps y -> -z (height becomes the y axis)
    const body = g.rotate(g.extrude(outline, h, { bevel: g.P1 }), [-90, 0, 0]);
    const m = g.stand(g.paint(body, g.color("lagoon", 2)), [0, 0, 0]);
    const ex = R * Math.cos(a0 * DEG), ez = -R * Math.sin(a0 * DEG);
    const socks: PartSocket[] = [
      { id: "top", type: "flat", pos: [0, h, -R], normal: "+y" },
      { id: "bottom", type: "flat", pos: [0, 0, -R], normal: "-y" },
      { id: "n", type: "flat", pos: [0, h / 2, -ro], normal: "-z" },
      { id: "end_e", type: "rail", pos: [ex, h / 2, ez], normal: "+z" },
      { id: "end_w", type: "rail", pos: [-ex, h / 2, ez], normal: "+z" },
    ];
    return withHullSockets(m, socks);
  },
});
