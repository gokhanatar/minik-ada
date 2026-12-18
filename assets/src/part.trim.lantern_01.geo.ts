import { defineRecipe, LIMITED_Q, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Lantern cap: bottom tray, glowing glass body, four corner uprights, conical top and hanging ring.
// Scale class LIMITED (uniform 0.75..1.5; dimensions are regenerated, the chamfer is not
// stretched). Hang socket on top.
export default defineRecipe({
  id: "part.trim.lantern_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["lantern", "light", "trim"],
  params: { q: LIMITED_Q },
  build(g, p) {
    const f = p.q / 4;
    const u = (n: number) => um(n * f);
    const metal = g.color("pebble", 4);
    const base = g.stand(g.paint(g.roundedBox([u(6), u(1), u(6)], g.P1), metal), [0, 0, 0]);
    const glass = g.stand(g.paint(g.cylinder(u(2.2), u(2.2), u(5), g.P1), g.emit("warm")), [0, u(1), 0]);
    const post = g.paint(g.roundedBox([u(1), u(5), u(1)], g.P1), metal);
    const posts = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => g.stand(post, [sx * u(2.2), u(1), sz * u(2.2)])));
    const cap = g.stand(g.paint(g.cylinder(0, u(3.5), u(3), g.P1), metal), [0, u(6), 0]);
    const ringR = u(1.2), ringr = u(0.4);
    const ring = g.at(g.paint(g.torus(ringR, ringr), metal), [0, u(9) + ringR - u(0.2), 0], [90, 0, 0]);
    const top = u(9) + 2 * ringR + ringr - u(0.2);
    let m = g.merge(base, glass, ...posts, cap, ring);
    m = g.markLight(m, "light", [0, u(3.5), 0]);
    const socks: PartSocket[] = [
      { id: "hook", type: "hook", pos: [0, top, 0], normal: "+y" },
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
    ];
    return withHullSockets(m, socks);
  },
});
