import { defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Ramp: wedge with a vertical face at the -z end; the low end at +z finishes with a chubby lip.
// Length, width and height have handles.
export default defineRecipe({
  id: "part.floor.ramp_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["ramp", "slope", "floor", "architecture"],
  params: {
    len: { min: 8, max: 96, step: 4, default: 32 },
    wid: { min: 8, max: 64, step: 4, default: 16 },
    hgt: { min: 4, max: 48, step: 4, default: 16 },
  },
  handles: { len: "length", wid: "width", hgt: "height" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid), H = um(p.hgt);
    const m = g.paint(g.rotate(g.wedge([L, H, W], 0, { bevel: g.P1 }), [0, -90, 0]), g.color("clay", 2));
    const socks: PartSocket[] = [
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "back", type: "flat", pos: [0, H / 2, -L / 2], normal: "-z" },
      { id: "top", type: "edge", pos: [0, H, -L / 2 + um(1)], normal: "+y" },
      { id: "front", type: "edge", pos: [0, um(1), L / 2], normal: "+z" },
    ];
    return withHullSockets(m, socks);
  },
});
