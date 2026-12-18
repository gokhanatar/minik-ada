import { cellCenters, defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Beam: horizontal timber with a square section. Length and section have handles. Post holes under
// the ends, a hang point in the middle (lantern, swing), flat sockets on a cell grid on top.
export default defineRecipe({
  id: "part.post.beam_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["beam", "architecture"],
  params: {
    len: { min: 8, max: 96, step: 4, default: 32 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
  },
  handles: { len: "length", thick: "width" },
  build(g, p) {
    const L = um(p.len), t = um(p.thick);
    const m = g.stand(g.paint(g.roundedBox([L, t, t], g.P1), g.color("clay", 3)), [0, 0, 0]);
    const socks: PartSocket[] = [
      ...cellCenters(L, 4).map((x, i): PartSocket => ({ id: i ? `top${i}` : "top", type: "flat", pos: [x, t, 0], normal: "+y" })),
      { id: "hang", type: "hang", pos: [0, 0, 0], normal: "-y" },
      { id: "hole_e", type: "hole", pos: [L / 2 - t / 2, 0, 0], normal: "-y" },
      { id: "hole_w", type: "hole", pos: [-L / 2 + t / 2, 0, 0], normal: "-y" },
      { id: "end_e", type: "rail", pos: [L / 2, t / 2, 0], normal: "+x" },
      { id: "end_w", type: "rail", pos: [-L / 2, t / 2, 0], normal: "-x" },
      { id: "s", type: "flat", pos: [0, t / 2, t / 2], normal: "+z" },
      { id: "n", type: "flat", pos: [0, t / 2, -t / 2], normal: "-z" },
    ];
    return withHullSockets(m, socks);
  },
});
