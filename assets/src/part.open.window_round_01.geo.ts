import { defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Round window: torus frame (outer diameter 18 U, overhangs a 16 U opening by 1 U), glass disc and
// mullions: none / cross / sun rays. A pin on the back face plugs into the opening.
export default defineRecipe({
  id: "part.open.window_round_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["window", "round", "opening", "glass"],
  params: {
    bars: { min: 0, max: 2, step: 1, default: 1 },
  },
  build(g, p) {
    const R = um(8), r = um(1);
    const frameCol = g.color("pebble", 1);
    const cy = R + r;
    const frame = g.at(g.paint(g.torus(R, r), frameCol), [0, cy, 0], [90, 0, 0]);
    const glass = g.at(g.paint(g.cylinder(R, R, um(1), g.P1), g.color("lagoon", 1)), [0, cy, -r + um(0.5)], [90, 0, 0]);
    const parts: Mesh[] = [frame, glass];
    const bar = g.paint(g.roundedBox([2 * R, um(1), um(1)], g.P1), frameCol);
    const angles = p.bars === 1 ? [0, 90] : p.bars === 2 ? [0, 45, 90, 135] : [];
    for (const a of angles) parts.push(g.at(bar, [0, cy, -r + um(1)], [0, 0, a]));
    const socks: PartSocket[] = [
      { id: "insert", type: "insert", pos: [0, cy, -r], normal: "-z" },
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "top", type: "flat", pos: [0, 2 * cy, 0], normal: "+y" },
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
