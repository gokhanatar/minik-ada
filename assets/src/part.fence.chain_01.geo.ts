import { defineRecipe, um, withHullSockets, type PartSocket, type Vec3 } from "../../packages/geo/src/index";

// Chain / rope: thick rope sagging between two rings (parabolic sweep). Length has a handle;
// the sag is 12% of the length. Hang sockets at the ends, a flat socket at the lowest point.
export default defineRecipe({
  id: "part.fence.chain_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["chain", "rope", "fence"],
  params: {
    len: { min: 16, max: 96, step: 4, default: 32 },
  },
  handles: { len: "length" },
  build(g, p) {
    const L = um(p.len), r = um(0.6), R = um(1.2), rr = um(0.45);
    const sag = 0.12 * L;
    const x0 = -L / 2 + R + rr;
    const y0 = r + sag;
    const n = g.detail === 0 ? 16 : g.detail === 1 ? 8 : 4;
    const pts: Vec3[] = Array.from({ length: n + 1 }, (_, i) => {
      const x = x0 + ((2 * -x0) * i) / n;
      const f = x / x0;
      return [x, r + sag * f * f, 0];
    });
    const section = g.arc([0, 0], r, 0, 360).slice(0, -1);
    const rope = g.paint(g.sweep(section, pts, { caps: true }), g.color("clay", 3));
    const ring = g.paint(g.torus(R, rr), g.color("pebble", 3));
    const ringL = g.at(ring, [-L / 2 + R + rr, y0, 0], [90, 0, 0]);
    const ringR = g.at(ring, [L / 2 - R - rr, y0, 0], [90, 0, 0]);
    const socks: PartSocket[] = [
      { id: "end_e", type: "hang", pos: [L / 2, y0, 0], normal: "+x" },
      { id: "end_w", type: "hang", pos: [-L / 2, y0, 0], normal: "-x" },
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
    ];
    return withHullSockets(g.merge(rope, ringL, ringR), socks);
  },
});
