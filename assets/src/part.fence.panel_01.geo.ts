import { defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Fence section: chubby pickets with two rails behind them. Length, height (0.5..0.75 m) and picket
// count have handles; rail sockets at the ends to a fence post or a neighboring section.
export default defineRecipe({
  id: "part.fence.panel_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["fence", "picket", "wood"],
  params: {
    len: { min: 16, max: 64, step: 4, default: 16 },
    hgt: { min: 8, max: 12, step: 1, default: 9 },
    count: { min: 2, max: 12, step: 1, default: 3 },
  },
  handles: { len: "length", hgt: "height", count: "steps" },
  build(g, p) {
    const L = um(p.len), H = um(p.hgt);
    const pw = um(2), pd = um(1);
    const span = L - pw - um(1);
    const n = Math.max(2, Math.min(p.count, Math.floor(span / um(2.5)) + 1));
    const picket = g.paint(g.roundedBox([pw, H, pd], g.P1), g.color("pebble", 1));
    const parts: Mesh[] = Array.from({ length: n }, (_, i) => g.stand(picket, [-span / 2 + (span * i) / (n - 1), 0, pd / 2]));
    const rail = g.paint(g.roundedBox([L, um(1.5), um(1)], g.P1), g.color("clay", 3));
    const zr = -um(0.5);
    for (const f of [0.3, 0.72]) parts.push(g.at(rail, [0, H * f, zr]));
    const socks: PartSocket[] = [
      { id: "end_e", type: "rail", pos: [L / 2, H * 0.3, zr], normal: "+x" },
      { id: "end_w", type: "rail", pos: [-L / 2, H * 0.3, zr], normal: "-x" },
      { id: "bottom", type: "flat", pos: [-span / 2, 0, pd / 2], normal: "-y" },
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
