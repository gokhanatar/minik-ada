import { cellCenters, defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Parapet wall: bottom base, top handrail and chubby balusters between them. Length, height and
// baluster count (a point array like the step counter) have handles; thickness 4 U.
export default defineRecipe({
  id: "part.wall.parapet_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["wall", "parapet", "railing", "architecture"],
  params: {
    len: { min: 16, max: 96, step: 4, default: 32 },
    hgt: { min: 8, max: 24, step: 2, default: 12 },
    count: { min: 2, max: 12, step: 1, default: 4 },
  },
  handles: { len: "length", hgt: "height", count: "steps" },
  build(g, p) {
    const L = um(p.len), H = um(p.hgt), T = um(4);
    const base = um(3), capH = um(2);
    const stone = g.color("pebble", 1), dark = g.color("pebble", 3);
    const plinth = g.stand(g.paint(g.roundedBox([L, base, T], g.P1), dark), [0, 0, 0]);
    const cap = g.stand(g.paint(g.roundedBox([L, capH, T], g.P1), dark), [0, H - capH, 0]);
    const ph = H - base - capH + um(1);
    const post = g.paint(g.cylinder(um(1.25), um(1.5), ph, g.P1), stone);
    const span = L - um(6);
    const n = Math.max(2, Math.min(p.count, Math.floor(span / um(3)) + 1));
    const posts = Array.from({ length: n }, (_, i) => g.stand(post, [-span / 2 + (span * i) / (n - 1), base - um(0.5), 0]));
    const socks: PartSocket[] = [
      ...cellCenters(L, 4).flatMap((x, i): PartSocket[] => [
        { id: i ? `top${i}` : "top", type: "ridge", pos: [x, H, 0], normal: "+y" },
        { id: i ? `bottom${i}` : "bottom", type: "flat", pos: [x, 0, 0], normal: "-y" },
      ]),
      { id: "end_e", type: "rail", pos: [L / 2, base / 2, 0], normal: "+x" },
      { id: "end_w", type: "rail", pos: [-L / 2, base / 2, 0], normal: "-x" },
    ];
    return withHullSockets(g.merge(plinth, cap, ...posts), socks);
  },
});
