import { cellCenters, DEG, defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Gable roof: triangular gable body (wall color) with two thick tile slabs and
// a ridge roll on top. The ridge runs along z. The eave overhang widens
// together with the body (flat soffit underneath), so the base at y = 0 sits on
// top of the walls. If the peak height exceeds 96 U, the slope is pulled back.
export default defineRecipe({
  id: "part.roof.gable_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["roof", "gable", "architecture"],
  params: {
    len: { min: 16, max: 96, step: 4, default: 32 },
    wid: { min: 16, max: 96, step: 4, default: 32 },
    pitch: { min: 15, max: 60, step: 15, default: 45 },
    over: { min: 0, max: 8, step: 2, default: 2 },
  },
  handles: { len: "length", wid: "width", pitch: "pitch", over: "length" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid), O = um(p.over), tr = um(2);
    const Wb = W + 2 * O;
    let S = p.pitch;
    while (S > 15 && (Wb / 2) * Math.tan(S * DEG) + tr > um(96)) S -= 15;
    const s = S * DEG;
    const hb = (Wb / 2) * Math.tan(s);
    const body = g.paint(g.wedge([Wb, hb, L], 0.5, { bevel: g.P1 }), g.color("pebble", 1));
    const tile = g.color("coral", 3);
    const sl = Wb / 2 / Math.cos(s);
    const slab = g.paint(g.roundedBox([sl, tr, L + 2 * O], g.P1), tile);
    const nx = Math.sin(s), ny = Math.cos(s);
    const cx = Wb / 4 + (nx * tr) / 2, cy = hb / 2 + (ny * tr) / 2;
    const right = g.at(slab, [cx, cy, 0], [0, 0, -S]);
    const left = g.at(slab, [-cx, cy, 0], [0, 0, S]);
    const ry = hb + tr / Math.cos(s);
    const ridge = g.at(g.paint(g.cylinder(um(1.5), um(1.5), L + 2 * O, g.P1), g.color("coral", 4)), [0, ry, 0], [90, 0, 0]);
    const top = ry + um(1.5);
    const zs = cellCenters(L, 2);
    const wx = W / 2 - um(2);
    const socks: PartSocket[] = [
      ...zs.flatMap((z, i): PartSocket[] => [
        { id: `eave_e${i}`, type: "eave", pos: [wx, 0, z], normal: "-y" },
        { id: `eave_w${i}`, type: "eave", pos: [-wx, 0, z], normal: "-y" },
        { id: `ridge${i}`, type: "edge", pos: [0, top, z], normal: "+y" },
      ]),
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "gable_s", type: "flat", pos: [0, hb / 3, L / 2], normal: "+z" },
      { id: "gable_n", type: "flat", pos: [0, hb / 3, -L / 2], normal: "-z" },
    ];
    return withHullSockets(g.merge(body, right, left, ridge), socks);
  },
});
