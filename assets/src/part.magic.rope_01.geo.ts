import { defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Rope: three-ply sagging rope (twisted), hanging ring at the top, knot at the bottom. Length has a
// handle; hang sockets at both ends. Not self-supporting; it is a connector (scale FIXED).
export default defineRecipe({
  id: "part.magic.rope_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["rope", "magic", "hang"],
  params: {
    len: { min: 8, max: 96, step: 4, default: 32 },
  },
  handles: { len: "length" },
  build(g, p) {
    const L = um(p.len), r = um(0.6), off = um(0.55);
    const knotR = um(1.4);
    const strand = g.paint(g.cylinder(r, r, L, g.P1), g.color("clay", 2));
    const strands = g.merge(
      ...[0, 120, 240].map((a) => g.stand(strand, [off * Math.cos((a * Math.PI) / 180), 0, off * Math.sin((a * Math.PI) / 180)])),
    );
    const angle = (360 * L) / um(80);
    const step = [30, 60, 120][g.detail]!;
    const rope = g.stand(g.twist(strands, angle, { segments: Math.max(1, Math.ceil(angle / step)) }), [0, knotR, 0]);
    const knot = g.stand(g.paint(g.sphere(knotR), g.color("clay", 3)), [0, 0, 0]);
    const ringR = um(1.4), ringr = um(0.5);
    const ring = g.at(g.paint(g.torus(ringR, ringr), g.color("clay", 3)), [0, knotR + L + ringR - um(0.3), 0], [90, 0, 0]);
    const top = knotR + L + 2 * ringR + ringr - um(0.3);
    const socks: PartSocket[] = [
      { id: "hook", type: "hook", pos: [0, top, 0], normal: "+y" },
      { id: "hang", type: "hang", pos: [0, 0, 0], normal: "-y" },
    ];
    return withHullSockets(g.merge(rope, knot, ring), socks);
  },
});
