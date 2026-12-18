import { defineRecipe, LIMITED_Q, um, withHullSockets, type PartSocket, type PNode } from "../../packages/geo/src/index";

// Balloon (magic support): teardrop lathe body, knot and short string;
// hang socket at the end of the string (a basket or sign hangs beneath
// it). Self-supporting; ready for the "sway" behavior. Scale LIMITED.
export default defineRecipe({
  id: "part.magic.balloon_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["balloon", "magic", "float"],
  params: { q: LIMITED_Q },
  build(g, p) {
    const f = p.q / 4;
    const R = um(8 * f), Hb = 2.2 * R, ls = um(8 * f), bead = um(0.8 * f);
    const y0 = ls + um(1.2 * f);
    const prof: [number, number][] = [
      [0.42, 0.12],
      [0.85, 0.36],
      [1, 0.58],
      [0.86, 0.82],
      [0.45, 0.97],
    ];
    const nodes: PNode[] = [[0, 0], ...prof.map(([x, y]): PNode => ({ p: [x * R, y * Hb], smooth: true })), [0, Hb]];
    const body = g.stand(g.paint(g.lathe(nodes), g.color("coral", 2)), [0, y0, 0]);
    const knot = g.stand(g.paint(g.cylinder(0.08 * R, 0.16 * R, um(1.6 * f), g.P1), g.color("coral", 3)), [0, ls, 0]);
    const string = g.stand(g.paint(g.cylinder(um(0.5), um(0.5), ls, g.P1), g.color("pebble", 2)), [0, bead, 0]);
    const end = g.stand(g.paint(g.sphere(bead), g.color("pebble", 2)), [0, 0, 0]);
    const socks: PartSocket[] = [
      { id: "hang", type: "hang", pos: [0, 0, 0], normal: "-y" },
      { id: "top", type: "flat", pos: [0, y0 + Hb, 0], normal: "+y" },
    ];
    return withHullSockets(g.merge(body, knot, string, end), socks);
  },
});
