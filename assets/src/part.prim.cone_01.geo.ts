import { defineRecipe, familyBevel, FREE_Q, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Koni: taban çapı 16 U, boy 16 U. Daralma tutamacı: 4 = sivri, daha azı kesik koni.
export default defineRecipe({
  id: "part.prim.cone_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["cone", "basic", "primitive"],
  params: {
    taper: { min: 0, max: 4, step: 1, default: 4 },
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  handles: { taper: "taper" },
  build(g, p) {
    const rx = um(2 * p.qx), rz = um(2 * p.qz), h = um(4 * p.qy);
    const r = Math.min(rx, rz);
    const rTop = r * (1 - p.taper / 4);
    const bv = Math.min(familyBevel(Math.min(2 * r, h)), g.P2);
    const m = g.paint(g.stand(g.cylinder(rTop, r, h, bv), [0, 0, 0]), g.color("apricot", 2));
    const socks: PartSocket[] = [
      { id: "top", type: rTop > 0 ? "flat" : "post", pos: [0, h, 0], normal: "+y" },
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
    ];
    const out = withHullSockets(m, socks);
    return rx === rz ? out : g.scale(out, [rx / r, 1, rz / r]);
  },
});
