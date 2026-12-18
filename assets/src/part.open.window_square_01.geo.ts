import { defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Square window: frame overhanging 1 U (single extrusion with a hole),
// glass inside, sill in front. Width handle is 16 or 32 U (matches the
// wall opening), height 12 U; mullions none / cross / vertical.
export default defineRecipe({
  id: "part.open.window_square_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["window", "opening", "glass"],
  params: {
    wid: { min: 16, max: 32, step: 16, default: 16 },
    bars: { min: 0, max: 2, step: 1, default: 1 },
  },
  handles: { wid: "width" },
  build(g, p) {
    const W = um(p.wid), OH = um(12), b = um(1), fd = um(2);
    const frameCol = g.color("pebble", 1);
    const outer: [number, number][] = [[-W / 2 - b, 0], [W / 2 + b, 0], [W / 2 + b, OH + 2 * b], [-W / 2 - b, OH + 2 * b]];
    const hole: [number, number][] = [[-W / 2, b], [W / 2, b], [W / 2, b + OH], [-W / 2, b + OH]];
    const frame = g.paint(g.extrude(outer, fd, { bevel: g.P1, holes: [hole] }), frameCol);
    const glass = g.stand(g.paint(g.roundedBox([W + um(0.5), OH + um(0.5), um(1)], g.P1), g.color("lagoon", 1)), [0, b - um(0.25), -fd / 2 + um(0.5)]);
    const parts: Mesh[] = [frame, glass];
    const bar = (w: number, h: number) => g.paint(g.roundedBox([w, h, um(1)], g.P1), frameCol);
    const zb = -fd / 2 + um(1.5);
    if (p.bars === 1) parts.push(g.at(bar(W, um(1)), [0, b + OH / 2, zb]), g.at(bar(um(1), OH), [0, b + OH / 2, zb]));
    else if (p.bars === 2) parts.push(g.at(bar(um(1), OH), [0, b + OH / 2, zb]));
    const sill = g.stand(g.paint(g.roundedBox([W + um(4), um(1.5), um(4)], g.P1), g.color("pebble", 3)), [0, 0, -fd / 2 + um(2)]);
    parts.push(sill);
    const socks: PartSocket[] = [
      { id: "insert", type: "insert", pos: [0, b + OH / 2, -fd / 2], normal: "-z" },
      { id: "hinge_w", type: "hinge", pos: [-W / 2 - um(2), b + OH / 2, 0], normal: "-x" },
      { id: "sill", type: "flat", pos: [0, um(1.5), fd / 2 + um(0.5)], normal: "+y" },
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
