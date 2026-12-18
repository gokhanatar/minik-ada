import { DEG, defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Conical roof: tower and lantern cap. Eave band at the base of the cone, finial ball on top.
// Radius, slope and eave have handles; if the peak exceeds 96 U, the slope is pulled back.
export default defineRecipe({
  id: "part.roof.cone_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["roof", "cone", "tower", "architecture"],
  params: {
    radius: { min: 8, max: 48, step: 8, default: 16 },
    pitch: { min: 15, max: 60, step: 15, default: 60 },
    over: { min: 0, max: 8, step: 2, default: 2 },
  },
  handles: { radius: "width", pitch: "pitch", over: "length" },
  build(g, p) {
    const R = um(p.radius), O = um(p.over);
    const Rb = R + O;
    const band = um(1.5), fr = um(1.5);
    let S = p.pitch;
    while (S > 15 && band + Rb * Math.tan(S * DEG) + 2 * fr > um(96)) S -= 15;
    const hc = Rb * Math.tan(S * DEG);
    const cone = g.stand(g.paint(g.cylinder(0, Rb, hc, g.P2), g.color("coral", 3)), [0, band, 0]);
    const ring = g.stand(g.paint(g.cylinder(Rb, Rb, band, g.P1), g.color("pebble", 1)), [0, 0, 0]);
    const finial = g.stand(g.paint(g.sphere(fr), g.color("honey", 2)), [0, band + hc - um(1), 0]);
    const top = band + hc - um(1) + 2 * fr;
    const wr = R - um(2);
    const socks: PartSocket[] = [
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "eave_e", type: "eave", pos: [wr, 0, 0], normal: "-y" },
      { id: "eave_w", type: "eave", pos: [-wr, 0, 0], normal: "-y" },
      { id: "eave_s", type: "eave", pos: [0, 0, wr], normal: "-y" },
      { id: "eave_n", type: "eave", pos: [0, 0, -wr], normal: "-y" },
      { id: "top", type: "peg", pos: [0, top, 0], normal: "+y" },
    ];
    return withHullSockets(g.merge(ring, cone, finial), socks);
  },
});
