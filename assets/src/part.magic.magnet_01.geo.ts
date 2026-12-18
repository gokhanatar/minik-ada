import { defineRecipe, LIMITED_Q, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Magnet stone (magic support): chubby rounded cube with a shiny button on each of its six faces;
// every node holds any part (the docs/15 "magic" universal socket). Self-supporting.
export default defineRecipe({
  id: "part.magic.magnet_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["magnet", "magic", "float"],
  params: { q: LIMITED_Q },
  build(g, p) {
    const f = p.q / 4;
    const s = um(12 * f), sr = um(2 * f), sh = um(1 * f);
    const body = g.paint(g.roundedBox([s, s, s], g.P3), g.color("lilac", 2));
    const stud = g.paint(g.cylinder(sr, sr, sh * 2, g.P1), g.color("lilac", 1));
    const d = s / 2;
    const rots: [number, number, number][] = [
      [0, 0, 0],
      [180, 0, 0],
      [0, 0, -90],
      [0, 0, 90],
      [90, 0, 0],
      [-90, 0, 0],
    ];
    const studs: Mesh[] = rots.map((r) => g.rotate(g.at(stud, [0, d, 0]), r));
    const m = g.stand(g.merge(body, ...studs), [0, 0, 0]);
    const c = d + sh;
    const socks: PartSocket[] = [
      { id: "top", type: "magic", pos: [0, 2 * c, 0], normal: "+y" },
      { id: "bottom", type: "magic", pos: [0, 0, 0], normal: "-y" },
      { id: "e", type: "magic", pos: [c, c, 0], normal: "+x" },
      { id: "w", type: "magic", pos: [-c, c, 0], normal: "-x" },
      { id: "s", type: "magic", pos: [0, c, c], normal: "+z" },
      { id: "n", type: "magic", pos: [0, c, -c], normal: "-z" },
    ];
    return withHullSockets(m, socks);
  },
});
