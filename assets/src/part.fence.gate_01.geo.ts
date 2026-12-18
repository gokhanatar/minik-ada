import { defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Garden gate: two uprights, top and bottom rails, a diagonal brace and intermediate pickets.
// Length and height have handles; hinge on the left upright, latch (rail) socket on the right.
export default defineRecipe({
  id: "part.fence.gate_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["gate", "fence", "wood"],
  params: {
    len: { min: 16, max: 48, step: 4, default: 16 },
    hgt: { min: 8, max: 16, step: 1, default: 10 },
  },
  handles: { len: "length", hgt: "height" },
  build(g, p) {
    const L = um(p.len), H = um(p.hgt), s = um(2), d = um(1.5);
    const wood = g.color("clay", 2), dark = g.color("clay", 3);
    const stile = g.paint(g.roundedBox([s, H, d], g.P1), dark);
    const rail = g.paint(g.roundedBox([L - 2 * s + um(0.5), um(1.5), d], g.P1), dark);
    const parts: Mesh[] = [g.stand(stile, [-L / 2 + s / 2, 0, 0]), g.stand(stile, [L / 2 - s / 2, 0, 0])];
    parts.push(g.at(rail, [0, um(2), 0]), g.at(rail, [0, H - um(2), 0]));
    const inner = L - 2 * s;
    const dx = inner, dy = H - um(4);
    parts.push(g.at(g.paint(g.roundedBox([Math.hypot(dx, dy) - um(1), um(1.5), um(1)], g.P1), dark), [0, H / 2, -d / 2], [0, 0, (Math.atan2(dy, dx) * 180) / Math.PI]));
    const n = Math.max(1, Math.floor(inner / um(4)));
    const pk = g.paint(g.roundedBox([um(1.5), H - um(3), um(1)], g.P1), wood);
    for (let i = 0; i < n; i++) parts.push(g.stand(pk, [-inner / 2 + (inner * (i + 0.5)) / n, um(1.5), d / 2]));
    const socks: PartSocket[] = [
      { id: "hinge_w", type: "hinge", pos: [-L / 2, H / 2, 0], normal: "-x" },
      { id: "latch_e", type: "rail", pos: [L / 2, H / 2, 0], normal: "+x" },
      { id: "bottom", type: "flat", pos: [-L / 2 + s / 2, 0, 0], normal: "-y" },
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
