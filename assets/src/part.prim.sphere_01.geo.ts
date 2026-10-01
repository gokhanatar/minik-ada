import { defineRecipe, FREE_Q, keepHullSockets, um, withSockets, type PartSocket } from "../../packages/geo/src/index";

// Küre: çap 16 U. Kesit açısı (90..360) portakal dilimi verir; kesik yüzler düz kapaklı.
export default defineRecipe({
  id: "part.prim.sphere_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["sphere", "ball", "basic", "primitive"],
  params: {
    seg: { min: 0, max: 3, step: 1, default: 3 },
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  build(g, p) {
    const rx = um(2 * p.qx), ry = um(2 * p.qy), rz = um(2 * p.qz);
    const r = Math.min(rx, ry, rz);
    const segDeg = 90 * (p.seg + 1);
    const body = segDeg === 360 ? g.sphere(r) : g.lathe(g.arc([0, 0], r, -90, 90), { arcDeg: segDeg, caps: true });
    const m = g.paint(g.stand(body, [0, 0, 0]), g.color("lavender", 2));
    const socks: PartSocket[] = [
      { id: "top", type: "flat", pos: [0, 2 * r, 0], normal: "+y" },
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "e", type: "flat", pos: [r, r, 0], normal: "+x" },
      { id: "w", type: "flat", pos: [-r, r, 0], normal: "-x" },
      { id: "s", type: "flat", pos: [0, r, r], normal: "+z" },
      { id: "n", type: "flat", pos: [0, r, -r], normal: "-z" },
    ];
    if (segDeg <= 180) socks.push({ id: "cut0", type: "flat", pos: [segDeg === 180 ? 0 : r / 2, r, 0], normal: "+z" });
    if (segDeg === 90) socks.push({ id: "cut1", type: "flat", pos: [0, r, -r / 2], normal: "-x" });
    const out = keepHullSockets(withSockets(m, socks));
    return rx === r && ry === r && rz === r ? out : g.scale(out, [rx / r, ry / r, rz / r]);
  },
});
