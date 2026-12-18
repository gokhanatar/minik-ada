import { cellCenters, defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Corner wall: single L-shaped piece (x arm at the back, z arm on the left). Arm lengths, height
// and thickness have handles. The inner corner chamfer is half the outer one (outline rounding).
export default defineRecipe({
  id: "part.wall.corner_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["wall", "corner", "architecture"],
  params: {
    len: { min: 8, max: 64, step: 4, default: 32 },
    wid: { min: 8, max: 64, step: 4, default: 32 },
    hgt: { min: 8, max: 96, step: 4, default: 32 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
  },
  handles: { len: "length", wid: "width", hgt: "height", thick: "width" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid), H = um(p.hgt), T = Math.min(um(p.thick), L / 2, W / 2);
    // the outline is drawn in XY; a -90 degree x rotation maps y -> -z (y = W/2 becomes the outer face of the back arm)
    const outline: [number, number][] = [
      [-L / 2, -W / 2],
      [-L / 2 + T, -W / 2],
      [-L / 2 + T, W / 2 - T],
      [L / 2, W / 2 - T],
      [L / 2, W / 2],
      [-L / 2, W / 2],
    ];
    const body = g.stand(g.rotate(g.extrude(outline, H, { bevel: g.P1 }), [-90, 0, 0]), [0, 0, 0]);
    const zb = -W / 2 + T / 2, xl = -L / 2 + T / 2;
    const socks: PartSocket[] = [];
    cellCenters(L, 2).forEach((x, i) => {
      socks.push({ id: `top_x${i}`, type: "ridge", pos: [x, H, zb], normal: "+y" }, { id: `bottom_x${i}`, type: "flat", pos: [x, 0, zb], normal: "-y" });
      socks.push({ id: `n${i}`, type: "flat", pos: [x, H / 2, -W / 2], normal: "-z" });
    });
    cellCenters(W, 2).forEach((z, i) => {
      socks.push({ id: `top_z${i}`, type: "ridge", pos: [xl, H, z], normal: "+y" }, { id: `bottom_z${i}`, type: "flat", pos: [xl, 0, z], normal: "-y" });
      socks.push({ id: `w${i}`, type: "flat", pos: [-L / 2, H / 2, z], normal: "-x" });
    });
    socks.push({ id: "end_e", type: "rail", pos: [L / 2, H / 2, zb], normal: "+x" }, { id: "end_s", type: "rail", pos: [xl, H / 2, W / 2], normal: "+z" });
    return withHullSockets(g.paint(body, g.color("pebble", 1)), socks);
  },
});
