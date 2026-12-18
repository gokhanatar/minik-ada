import { defineRecipe, faceCenterSockets, um, withHullSockets } from "../../packages/geo/src/index";

// Stepping stone: flat, generously rounded pebble disc. Radius and thickness have handles.
export default defineRecipe({
  id: "part.floor.step_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["step", "stone", "floor", "path"],
  params: {
    radius: { min: 4, max: 16, step: 2, default: 8 },
    thick: { min: 2, max: 8, step: 2, default: 2 },
  },
  handles: { radius: "width", thick: "height" },
  build(g, p) {
    const R = um(p.radius), T = um(p.thick);
    const m = g.stand(g.paint(g.cylinder(R * 0.92, R, T, Math.max(g.P1, Math.min(g.P2, T / 2))), g.color("pebble", 2)), [0, 0, 0]);
    return withHullSockets(m, faceCenterSockets(m, { "+y": "flat", "-y": "flat", "+x": "edge", "-x": "edge", "+z": "edge", "-z": "edge" }));
  },
});
