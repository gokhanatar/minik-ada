import { defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Planter box: window box / garden box; soil surface and chubby clumps of greenery. Length,
// width and height have handles. The back face attaches to the wall.
export default defineRecipe({
  id: "part.trim.planter_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["planter", "garden", "trim"],
  params: {
    len: { min: 16, max: 64, step: 4, default: 16 },
    wid: { min: 8, max: 32, step: 4, default: 8 },
    hgt: { min: 4, max: 16, step: 2, default: 6 },
  },
  handles: { len: "length", wid: "width", hgt: "height" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid), H = um(p.hgt);
    const box = g.stand(g.paint(g.roundedBox([L, H, W], g.P1), g.color("clay", 3)), [0, 0, 0]);
    const soil = g.stand(g.paint(g.roundedBox([L - um(1.5), um(1), W - um(1.5)], g.P1), g.color("clay", 4)), [0, H - um(0.5), 0]);
    const n = Math.max(1, Math.round(L / um(8)));
    const r = Math.min(W * 0.42, um(3.5));
    const leaf = g.paint(g.sphere(r), g.color("grass", 2));
    const blobs: Mesh[] = [];
    for (let i = 0; i < n; i++) blobs.push(g.stand(leaf, [-L / 2 + (L * (i + 0.5)) / n, H - r * 0.4, 0]));
    const socks: PartSocket[] = [
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "back", type: "flat", pos: [0, H / 2, -W / 2], normal: "-z" },
      { id: "front", type: "flat", pos: [0, H / 2, W / 2], normal: "+z" },
      { id: "e", type: "flat", pos: [L / 2, H / 2, 0], normal: "+x" },
      { id: "w", type: "flat", pos: [-L / 2, H / 2, 0], normal: "-x" },
    ];
    return withHullSockets(g.merge(box, soil, ...blobs), socks);
  },
});
