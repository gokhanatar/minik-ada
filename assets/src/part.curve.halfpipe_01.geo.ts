import { defineRecipe, FREE_Q, um, withHullSockets, type PartSocket, type PNode } from "../../packages/geo/src/index";

// Half cylinder (trough): curved face up; with the hole ratio it becomes a tunnel/arch shell
// (a trough when flipped). Length has a handle (along z), section radius follows the axis scale.
export default defineRecipe({
  id: "part.curve.halfpipe_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["halfpipe", "curved", "tunnel"],
  params: {
    len: { min: 4, max: 96, step: 4, default: 16 },
    hole: { min: 0, max: 3, step: 1, default: 0 },
    qy: FREE_Q,
  },
  handles: { len: "length" },
  build(g, p) {
    const r = um(2 * p.qy), L = um(p.len);
    let hole = p.hole;
    while (hole > 0 && r * (1 - hole / 4) < um(1)) hole--;
    const ri = (r * hole) / 4;
    const outline: PNode[] = hole === 0 ? g.arcPath([0, 0], r, 0, 180) : [...g.arcPath([0, 0], r, 0, 180), ...g.arcPath([0, 0], ri, 180, 0)];
    const m = g.stand(g.paint(g.extrude(outline, L, { bevel: g.P1 }), g.color("lagoon", 3)), [0, 0, 0]);
    const cy = hole === 0 ? (4 * r) / (3 * Math.PI) : ((4 / (3 * Math.PI)) * (r ** 3 - ri ** 3)) / (r * r - ri * ri);
    const socks: PartSocket[] = [
      { id: "top", type: "flat", pos: [0, r, 0], normal: "+y" },
      { id: "s", type: "flat", pos: [0, cy, L / 2], normal: "+z" },
      { id: "n", type: "flat", pos: [0, cy, -L / 2], normal: "-z" },
    ];
    if (hole === 0) socks.push({ id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" });
    else {
      const f = (r + ri) / 2;
      socks.push({ id: "bottom", type: "flat", pos: [-f, 0, 0], normal: "-y" }, { id: "bottom1", type: "flat", pos: [f, 0, 0], normal: "-y" });
    }
    return withHullSockets(m, socks);
  },
});
