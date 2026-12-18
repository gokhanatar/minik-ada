import { defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Fence post: 3 U square upright; cap flat / pointed / ball. Height has a handle. Rail sockets on
// all four sides for fence sections, pin at the bottom.
export default defineRecipe({
  id: "part.fence.post_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["fence", "peg", "wood"],
  params: {
    hgt: { min: 8, max: 24, step: 2, default: 12 },
    cap: { min: 0, max: 2, step: 1, default: 1 },
  },
  handles: { hgt: "height" },
  build(g, p) {
    const H = um(p.hgt), t = um(3);
    const wood = g.color("clay", 2), dark = g.color("clay", 3);
    const capH = p.cap === 0 ? 0 : um(2);
    const parts: Mesh[] = [g.stand(g.paint(g.roundedBox([t, H - capH, t], g.P1), wood), [0, 0, 0])];
    if (p.cap === 1) parts.push(g.taper(g.stand(g.paint(g.roundedBox([t, capH, t], g.P1), dark), [0, H - capH, 0]), 0.2, "y", H - capH + g.P1));
    else if (p.cap === 2) parts.push(g.stand(g.paint(g.sphere(t / 2), dark), [0, H - t, 0]));
    const ym = (H - capH) / 2;
    const socks: PartSocket[] = [
      { id: "bottom", type: "peg", pos: [0, 0, 0], normal: "-y" },
      { id: "top", type: p.cap === 0 ? "flat" : "peg", pos: [0, H, 0], normal: "+y" },
      { id: "e", type: "rail", pos: [t / 2, ym, 0], normal: "+x" },
      { id: "w", type: "rail", pos: [-t / 2, ym, 0], normal: "-x" },
      { id: "s", type: "rail", pos: [0, ym, t / 2], normal: "+z" },
      { id: "n", type: "rail", pos: [0, ym, -t / 2], normal: "-z" },
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
