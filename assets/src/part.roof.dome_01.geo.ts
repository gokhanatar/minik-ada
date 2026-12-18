import { defineRecipe, um, withHullSockets, type PartSocket, type PNode } from "../../packages/geo/src/index";

// Dome roof: hemisphere, onion or flattened dome; eave band at the base, finial on top.
// Radius has a handle, shape is a variant parameter.
export default defineRecipe({
  id: "part.roof.dome_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["roof", "dome", "tower", "architecture"],
  params: {
    radius: { min: 8, max: 48, step: 8, default: 16 },
    kind: { min: 0, max: 2, step: 1, default: 0 },
  },
  handles: { radius: "width" },
  build(g, p) {
    const R = um(p.radius);
    const band = um(1.5), fr = um(1.25);
    const n = g.detail === 0 ? 8 : g.detail === 1 ? 4 : 2;
    const nodes: PNode[] = [[0, 0], { p: [R - um(1), 0], r: g.P1 }];
    let H: number;
    if (p.kind === 1) {
      // onion: a smooth curve that swells from the base and narrows to a pointed top
      H = 1.5 * R;
      const pts: [number, number][] = [
        [R, 0.3],
        [0.85 * R, 0.55],
        [0.5 * R, 0.75],
        [0.22 * R, 0.9],
        [0.06 * R, 0.98],
      ];
      for (const [x, f] of pts) nodes.push({ p: [x, f * H], smooth: true });
      nodes.push([0, H]);
    } else {
      const B = p.kind === 2 ? 0.55 * R : R;
      H = B;
      for (let k = 1; k <= n; k++) {
        const a = (Math.PI / 2) * (k / n);
        const nn = [Math.cos(a) / R, Math.sin(a) / B];
        const l = Math.hypot(nn[0]!, nn[1]!);
        nodes.push({ p: [R * Math.cos(a), B * Math.sin(a)], n: [nn[0]! / l, nn[1]! / l] });
      }
    }
    const dome = g.stand(g.paint(g.lathe(nodes), g.color("lagoon", 3)), [0, band, 0]);
    const ring = g.stand(g.paint(g.cylinder(R, R, band, g.P1), g.color("pebble", 1)), [0, 0, 0]);
    const finial = g.stand(g.paint(g.sphere(fr), g.color("honey", 2)), [0, band + H - um(0.5), 0]);
    const top = band + H - um(0.5) + 2 * fr;
    const wr = R - um(2);
    const socks: PartSocket[] = [
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "eave_e", type: "eave", pos: [wr, 0, 0], normal: "-y" },
      { id: "eave_w", type: "eave", pos: [-wr, 0, 0], normal: "-y" },
      { id: "eave_s", type: "eave", pos: [0, 0, wr], normal: "-y" },
      { id: "eave_n", type: "eave", pos: [0, 0, -wr], normal: "-y" },
      { id: "top", type: "peg", pos: [0, top, 0], normal: "+y" },
    ];
    return withHullSockets(g.merge(ring, dome, finial), socks);
  },
});
