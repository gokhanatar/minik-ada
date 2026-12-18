import { cellCenters, defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Ridge and end ornament: round roll sitting on the roof ridge; ornaments at both ends (none / ball
// / curled horn / pointed). Length has a handle, ornament style is a variant parameter.
export default defineRecipe({
  id: "part.roof.ridge_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["roof", "ridge", "ornament", "architecture"],
  params: {
    len: { min: 8, max: 96, step: 4, default: 32 },
    kind: { min: 0, max: 3, step: 1, default: 1 },
  },
  handles: { len: "length" },
  build(g, p) {
    const L = um(p.len), r = um(1.5);
    const bar = g.stand(g.paint(g.rotate(g.cylinder(r, r, L, g.P1), [0, 0, 90]), g.color("coral", 4)), [0, 0, 0]);
    const gold = g.color("honey", 2);
    let orn: Mesh | null = null;
    if (p.kind === 1) orn = g.paint(g.sphere(um(2)), gold);
    else if (p.kind === 2) orn = g.paint(g.torus(um(1.5), um(0.75), 180), gold);
    else if (p.kind === 3) orn = g.paint(g.cylinder(0, um(1.5), um(5), g.P1), gold);
    const ends: Mesh[] = [];
    if (orn) {
      for (const sx of [-1, 1]) {
        const o = p.kind === 2 ? g.rotate(orn, [90, sx > 0 ? 0 : 180, 0]) : orn;
        ends.push(g.stand(o, [sx * (L / 2 - um(1.5)), r, 0]));
      }
    }
    const socks: PartSocket[] = [
      ...cellCenters(L, 4).map((x, i): PartSocket => ({ id: i ? `bottom${i}` : "bottom", type: "edge", pos: [x, 0, 0], normal: "-y" })),
      { id: "top", type: "flat", pos: [0, 2 * r, 0], normal: "+y" },
      { id: "end_e", type: "rail", pos: [L / 2, r, 0], normal: "+x" },
      { id: "end_w", type: "rail", pos: [-L / 2, r, 0], normal: "-x" },
    ];
    return withHullSockets(g.merge(bar, ...ends), socks);
  },
});
