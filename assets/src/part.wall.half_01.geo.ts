import { defineRecipe, um, wallSockets, withHullSockets } from "../../packages/geo/src/index";

// Yarım duvar: 1 m yüksek alçak duvar, üstünde iki yana 2 U taşan koyu harpuşta (kapak taşı).
// Boy, yükseklik ve kalınlık tutamaçlı.
export default defineRecipe({
  id: "part.wall.half_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["wall", "low", "architecture"],
  params: {
    len: { min: 8, max: 96, step: 4, default: 32 },
    hgt: { min: 8, max: 48, step: 4, default: 16 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
  },
  handles: { len: "length", hgt: "height", thick: "width" },
  build(g, p) {
    const L = um(p.len), H = um(p.hgt), T = um(p.thick);
    const cap = um(2);
    const body = g.paint(g.extrude([[-L / 2, 0], [L / 2, 0], [L / 2, H - cap], [-L / 2, H - cap]], T, { bevel: g.P1 }), g.color("pebble", 1));
    const coping = g.stand(g.paint(g.roundedBox([L, cap, T + um(4)], g.P1), g.color("pebble", 3)), [0, H - cap, 0]);
    return withHullSockets(g.merge(body, coping), wallSockets(L, H, T));
  },
});
