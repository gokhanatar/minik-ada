import { boxGridSockets, cellCenters, defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Flat roof / eave: slab overhanging the walls with a dark covering inset 1 U on top.
// Length, width, thickness and eave have handles.
export default defineRecipe({
  id: "part.roof.flat_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["roof", "flat", "eave", "architecture"],
  params: {
    len: { min: 16, max: 96, step: 4, default: 32 },
    wid: { min: 16, max: 96, step: 4, default: 32 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
    over: { min: 0, max: 8, step: 2, default: 4 },
  },
  handles: { len: "length", wid: "width", thick: "height", over: "length" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid), T = um(p.thick), O = um(p.over);
    const lx = L + 2 * O, wz = W + 2 * O, cap = um(1);
    const slab = g.stand(g.paint(g.roundedBox([lx, T, wz], g.P1), g.color("pebble", 2)), [0, 0, 0]);
    const top = g.stand(g.paint(g.roundedBox([lx - um(2), cap, wz - um(2)], g.P1), g.color("pebble", 3)), [0, T, 0]);
    const H = T + cap;
    const wx = L / 2 - um(2), wzz = W / 2 - um(2);
    const socks: PartSocket[] = [
      ...boxGridSockets(lx - um(2), H, wz - um(2), { "-y": null, "+x": null, "-x": null, "+z": null, "-z": null }),
      ...boxGridSockets(lx, T, wz, { "+y": null, "-y": null }, ).map((s) => ({ ...s, id: `side_${s.id}` })),
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      ...cellCenters(L, 2).flatMap((x, i): PartSocket[] => [
        { id: `wall_s${i}`, type: "eave", pos: [x, 0, wzz], normal: "-y" },
        { id: `wall_n${i}`, type: "eave", pos: [x, 0, -wzz], normal: "-y" },
      ]),
      ...cellCenters(W, 2).flatMap((z, i): PartSocket[] => [
        { id: `wall_e${i}`, type: "eave", pos: [wx, 0, z], normal: "-y" },
        { id: `wall_w${i}`, type: "eave", pos: [-wx, 0, z], normal: "-y" },
      ]),
    ];
    return withHullSockets(g.merge(slab, top), socks.slice(0, 24));
  },
});
