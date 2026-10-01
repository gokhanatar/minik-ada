import { defineRecipe, FREE_Q, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Kapsül: çap 16 U, boy 32 U (2 hücre). Tutamaçsız; boy ve çap eksen ölçeğiyle değişir.
export default defineRecipe({
  id: "part.prim.capsule_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["capsule", "basic", "primitive"],
  params: {
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  build(g, p) {
    const rx = um(2 * p.qx), rz = um(2 * p.qz);
    const r = Math.min(rx, rz);
    const H = Math.max(um(8 * p.qy), 2 * r);
    const m = g.paint(g.stand(g.capsule(r, H), [0, 0, 0]), g.color("grass", 2));
    const socks: PartSocket[] = [
      { id: "top", type: "flat", pos: [0, H, 0], normal: "+y" },
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "e", type: "flat", pos: [r, H / 2, 0], normal: "+x" },
      { id: "w", type: "flat", pos: [-r, H / 2, 0], normal: "-x" },
      { id: "s", type: "flat", pos: [0, H / 2, r], normal: "+z" },
      { id: "n", type: "flat", pos: [0, H / 2, -r], normal: "-z" },
    ];
    const out = withHullSockets(m, socks);
    return rx === rz ? out : g.scale(out, [rx / r, 1, rz / r]);
  },
});
