import { defineRecipe } from "../../packages/geo/src/index";

// Windsock pole: ring at the top of the pole with a striped cone-shaped sock attached to it.
export default defineRecipe({
  id: "deco.sign.windsock_pole_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["sign", "windsock", "pole", "beach"],
  params: {
    droop: { min: 0, max: 2, step: 1, default: 1 },
  },
  build(g, p) {
    const pole = g.color("pebble", 2);
    const red = g.color("coral", 2);
    const white = g.color("pebble", 1);
    const H = 1.9;
    const base = g.stand(g.paint(g.cylinder(0.13, 0.16, 0.1, g.P1), pole), [0, 0, 0]);
    const mast = g.stand(g.paint(g.cylinder(0.03, 0.035, H, g.P1), pole), [0, 0.08, 0]);
    const cap = g.lod(1) && g.stand(g.paint(g.sphere(0.045), red), [0, H + 0.06, 0]);
    const L = 0.62;
    const sock = g.lathe([
      { p: [0, 0], c: red },
      { p: [0.11, 0], r: g.P1 },
      { p: [0.1, L * 0.25], smooth: true, c: white },
      { p: [0.085, L * 0.5], smooth: true, c: red },
      { p: [0.07, L * 0.75], smooth: true, c: white },
      { p: [0.055, L], r: g.P1 },
      [0, L],
    ]);
    const angle = -90 + 8 + p.droop * 10;
    const sockM = g.at(sock, [0.06, H - 0.06, 0], [0, 0, angle]);
    const ring = g.at(g.paint(g.torus(0.11, 0.02), pole), [0.06, H - 0.06, 0], [0, 0, angle]);
    return g.merge(base, mast, cap, sockM, g.lod(0) && ring);
  },
});
