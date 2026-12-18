import { defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Shutter: slanted louver slats inside a frame; covers the window opening (hinge on the left side
// for open/close). Width handle is 16 or 32 U, height 14 U.
export default defineRecipe({
  id: "part.open.shutter_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["shutter", "opening", "wood"],
  params: {
    wid: { min: 16, max: 32, step: 16, default: 16 },
  },
  handles: { wid: "width" },
  build(g, p) {
    const W = um(p.wid) + um(2), H = um(14), b = um(1.5), fd = um(1.5);
    const col = g.color("mint", 3);
    const outer: [number, number][] = [[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]];
    const hole: [number, number][] = [[-W / 2 + b, b], [W / 2 - b, b], [W / 2 - b, H - b], [-W / 2 + b, H - b]];
    const frame = g.paint(g.extrude(outer, fd, { bevel: g.P1, holes: [hole] }), col);
    const n = 5;
    const inner = H - 2 * b;
    const slat = g.paint(g.roundedBox([W - 2 * b + um(0.5), inner / n + um(0.3), um(0.8)], g.P1), g.color("mint", 2));
    const parts: Mesh[] = [frame];
    for (let i = 0; i < n; i++) parts.push(g.at(slat, [0, b + (inner * (i + 0.5)) / n, 0], [-25, 0, 0]));
    const socks: PartSocket[] = [
      { id: "insert", type: "insert", pos: [0, H / 2, -fd / 2], normal: "-z" },
      { id: "hinge_w", type: "hinge", pos: [-W / 2, H / 2, 0], normal: "-x" },
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
