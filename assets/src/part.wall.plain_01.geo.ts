import { defineRecipe, um, wallSockets, withHullSockets } from "../../packages/geo/src/index";

// Duvar: boy 32 U (2 hücre), yükseklik 32 U (kat), kalınlık 4 U (0.25 m). Tek pahlı ekstrüzyon;
// boy, yükseklik ve kalınlık tutamaçlı. Yan yana duvarlar uç ray soketleriyle birleşir.
export default defineRecipe({
  id: "part.wall.plain_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["wall", "architecture"],
  params: {
    len: { min: 8, max: 96, step: 4, default: 32 },
    hgt: { min: 8, max: 96, step: 4, default: 32 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
  },
  handles: { len: "length", hgt: "height", thick: "width" },
  build(g, p) {
    const L = um(p.len), H = um(p.hgt), T = um(p.thick);
    const body = g.extrude([[-L / 2, 0], [L / 2, 0], [L / 2, H], [-L / 2, H]], T, { bevel: g.P1 });
    return withHullSockets(g.paint(body, g.color("pebble", 1)), wallSockets(L, H, T));
  },
});
