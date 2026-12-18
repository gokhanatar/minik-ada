import { defineRecipe, faceCenterSockets, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Post: chubby round upright (diameter 4 U = 0.25 m), cap none /
// ball / square. Height and diameter have handles. The bottom end is
// a pin (plugs into a hole); without a cap the top end is a pin too.
export default defineRecipe({
  id: "part.post.round_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["peg", "column", "architecture"],
  params: {
    hgt: { min: 8, max: 96, step: 4, default: 32 },
    thick: { min: 2, max: 8, step: 1, default: 4 },
    cap: { min: 0, max: 2, step: 1, default: 0 },
  },
  handles: { hgt: "height", thick: "width" },
  build(g, p) {
    const H = um(p.hgt), r = um(p.thick) / 2;
    const wood = g.color("clay", 2), dark = g.color("clay", 3);
    const capH = p.cap === 0 ? 0 : p.cap === 1 ? 2.4 * r : um(2);
    const shaft = g.stand(g.paint(g.cylinder(r, r, H - capH, g.P1), wood), [0, 0, 0]);
    let capM: Mesh | null = null;
    if (p.cap === 1) capM = g.stand(g.paint(g.sphere(1.2 * r), dark), [0, H - capH, 0]);
    else if (p.cap === 2) capM = g.stand(g.paint(g.roundedBox([2 * r + um(2), capH, 2 * r + um(2)], g.P1), dark), [0, H - capH, 0]);
    const m = g.merge(shaft, capM);
    const socks: PartSocket[] = [
      { id: "bottom", type: "peg", pos: [0, 0, 0], normal: "-y" },
      { id: "top", type: p.cap === 0 ? "peg" : "flat", pos: [0, H, 0], normal: "+y" },
    ];
    if (p.cap === 0) socks.push(...faceCenterSockets(m, { "+x": "flat", "-x": "flat", "+z": "flat", "-z": "flat" }));
    return withHullSockets(m, socks);
  },
});
