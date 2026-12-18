import { DEG, defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Brace (diagonal): slanted bar with two pads, one at the bottom end sitting on the ground and one
// at the top end under a beam. Horizontal span and slope have handles (height = span x tan slope).
export default defineRecipe({
  id: "part.post.brace_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["brace", "strut", "architecture"],
  params: {
    len: { min: 8, max: 64, step: 4, default: 16 },
    pitch: { min: 15, max: 60, step: 15, default: 45 },
  },
  handles: { len: "length", pitch: "pitch" },
  build(g, p) {
    const L = um(p.len), H = Math.max(um(3), L * Math.tan(p.pitch * DEG));
    const wood = g.color("clay", 3);
    const padW = um(4), padH = um(1), padD = um(3);
    const pad = g.paint(g.roundedBox([padW, padH, padD], g.P1), g.color("clay", 4));
    const x0 = -L / 2 + padW / 2, x1 = L / 2 - padW / 2;
    const p0: [number, number] = [x0, padH / 2], p1: [number, number] = [x1, H - padH / 2];
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.max(um(1), Math.hypot(dx, dy) - um(4));
    const bar = g.at(g.paint(g.roundedBox([len, um(2), um(2)], g.P1), wood), [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 0], [0, 0, Math.atan2(dy, dx) / DEG]);
    const m = g.merge(g.stand(pad, [x0, 0, 0]), g.stand(pad, [x1, H - padH, 0]), bar);
    const socks: PartSocket[] = [
      { id: "bottom", type: "flat", pos: [x0, 0, 0], normal: "-y" },
      { id: "top", type: "flat", pos: [x1, H, 0], normal: "+y" },
    ];
    return withHullSockets(m, socks);
  },
});
