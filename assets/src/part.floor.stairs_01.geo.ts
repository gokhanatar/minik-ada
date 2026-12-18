import { defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Stairs: extrusion of a single chamfered step profile; rises toward -z (back face vertical).
// Width, total height and step count have handles; if the step riser falls outside 2..6 U, the step
// count is snapped to the nearest valid value. Step depth is 4 U.
export default defineRecipe({
  id: "part.floor.stairs_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["stairs", "steps", "floor", "architecture"],
  params: {
    wid: { min: 8, max: 64, step: 4, default: 16 },
    hgt: { min: 8, max: 64, step: 4, default: 16 },
    steps: { min: 2, max: 12, step: 1, default: 4 },
  },
  handles: { wid: "width", hgt: "height", steps: "steps" },
  build(g, p) {
    const W = um(p.wid), H = um(p.hgt);
    const n = Math.min(Math.max(p.steps, Math.ceil(p.hgt / 6)), Math.floor(p.hgt / 2));
    const rise = H / n, tread = um(4), run = n * tread;
    const outline: [number, number][] = [[-run / 2, 0], [run / 2, 0]];
    for (let k = 1; k <= n; k++) {
      const x = run / 2 - (k - 1) * tread;
      outline.push([x, k * rise]);
      if (k < n) outline.push([x - tread, k * rise]);
    }
    outline.push([-run / 2, H]);
    // the outline's x becomes -z with a -90 degree yaw: the back (x = -run/2) lands at z = -run/2
    const m = g.paint(g.rotate(g.extrude(outline, W, { bevel: g.P1 }), [0, -90, 0]), g.color("clay", 2));
    const socks: PartSocket[] = [
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "back", type: "flat", pos: [0, H / 2, -run / 2], normal: "-z" },
      { id: "top", type: "flat", pos: [0, H, -run / 2 + tread / 2], normal: "+y" },
      { id: "front", type: "edge", pos: [0, rise / 2, run / 2], normal: "+z" },
      { id: "e", type: "flat", pos: [W / 2, H / 3, -run / 6], normal: "+x" },
      { id: "w", type: "flat", pos: [-W / 2, H / 3, -run / 6], normal: "-x" },
    ];
    return withHullSockets(m, socks);
  },
});
