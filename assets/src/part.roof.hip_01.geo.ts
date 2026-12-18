import { DEG, defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Hip roof corner: four-slope hip (pavilion) roof on a square plan; chubby finial ball on top.
// Used as a square tower or as the end of a hip roof. Width, slope and eave have handles.
export default defineRecipe({
  id: "part.roof.hip_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["roof", "hip", "architecture"],
  params: {
    wid: { min: 16, max: 96, step: 4, default: 32 },
    pitch: { min: 15, max: 60, step: 15, default: 45 },
    over: { min: 0, max: 8, step: 2, default: 2 },
  },
  handles: { wid: "width", pitch: "pitch", over: "length" },
  build(g, p) {
    const W = um(p.wid), O = um(p.over);
    const Wb = W + 2 * O;
    const fr = um(1.5);
    let S = p.pitch;
    while (S > 15 && (Wb / 2) * Math.tan(S * DEG) + 2 * fr > um(96)) S -= 15;
    const hb = (Wb / 2) * Math.tan(S * DEG);
    const body = g.taper(g.stand(g.paint(g.roundedBox([Wb, hb, Wb], g.P1), g.color("coral", 3)), [0, 0, 0]), 0.06, "y", g.P1);
    const finial = g.stand(g.paint(g.sphere(fr), g.color("coral", 4)), [0, hb - um(0.5), 0]);
    const top = hb - um(0.5) + 2 * fr;
    const wx = W / 2 - um(2);
    const socks: PartSocket[] = [
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "eave_e", type: "eave", pos: [wx, 0, 0], normal: "-y" },
      { id: "eave_w", type: "eave", pos: [-wx, 0, 0], normal: "-y" },
      { id: "eave_s", type: "eave", pos: [0, 0, wx], normal: "-y" },
      { id: "eave_n", type: "eave", pos: [0, 0, -wx], normal: "-y" },
      { id: "top", type: "peg", pos: [0, top, 0], normal: "+y" },
    ];
    return withHullSockets(g.merge(body, finial), socks);
  },
});
