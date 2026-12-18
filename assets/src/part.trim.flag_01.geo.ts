import { defineRecipe, um, withHullSockets, type PartSocket, type PNode } from "../../packages/geo/src/index";

// Flag: pole with a finial ball and fabric slightly bent by the wind (bend). Fabric shape rectangle
// / swallowtail / pennant; length and width have handles. The fabric takes a Drawing Board print.
export default defineRecipe({
  id: "part.trim.flag_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["flag", "pole", "trim"],
  params: {
    len: { min: 8, max: 32, step: 4, default: 16 },
    wid: { min: 8, max: 24, step: 4, default: 12 },
    kind: { min: 0, max: 2, step: 1, default: 0 },
  },
  handles: { len: "length", wid: "width" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid), H = Math.max(um(32), W + um(12));
    const pole = g.stand(g.paint(g.cylinder(um(0.75), um(0.75), H, g.P1), g.color("pebble", 3)), [0, 0, 0]);
    const fr = um(1.25);
    const finial = g.stand(g.paint(g.sphere(fr), g.color("honey", 2)), [0, H - um(0.5), 0]);
    const x0 = um(0.5);
    const outline: PNode[] =
      p.kind === 2
        ? [[x0, -W], [x0 + L, -W / 2], [x0, 0]]
        : p.kind === 1
          ? [[x0, -W], [x0 + L, -W], [x0 + L * 0.7, -W / 2], [x0 + L, 0], [x0, 0]]
          : [[x0, -W], [x0 + L, -W], [x0 + L, 0], [x0, 0]];
    const cloth = g.plate(outline, um(1));
    const waved = g.bend(g.at(cloth, [0, H - um(2), 0]), 25, { axis: "x", toward: "z", from: "start" });
    const flag = g.paint(waved, g.color("coral", 2));
    const top = H - um(0.5) + 2 * fr;
    const socks: PartSocket[] = [
      { id: "bottom", type: "peg", pos: [0, 0, 0], normal: "-y" },
      { id: "top", type: "peg", pos: [0, top, 0], normal: "+y" },
    ];
    return withHullSockets(g.merge(pole, finial, flag), socks);
  },
});
