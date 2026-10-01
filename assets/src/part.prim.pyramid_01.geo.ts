import { boxGridSockets, defineRecipe, FREE_Q, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Piramit: 16 U kare taban, boy 16 U. Pahlı kutunun daraltılmasıyla üretilir (yüzler düz,
// pahlar korunur); daralma tutamacı 4'te tepe tombul küçük bir düzlükle biter.
export default defineRecipe({
  id: "part.prim.pyramid_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["pyramid", "basic", "primitive"],
  params: {
    taper: { min: 0, max: 4, step: 1, default: 4 },
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  handles: { taper: "taper" },
  build(g, p) {
    const w = um(4 * p.qx), h = um(4 * p.qy), d = um(4 * p.qz);
    const ratio = Math.max(1 - p.taper / 4, 0.12);
    const box = g.stand(g.paint(g.roundedBox([w, h, d], h < 0.5 || Math.min(w, d) < 0.5 ? g.P1 : g.P2), g.color("sprout", 2)), [0, 0, 0]);
    const m = g.taper(box, ratio, "y", g.P2);
    const socks: PartSocket[] = [
      ...boxGridSockets(w, h, d, { "+y": null, "+x": null, "-x": null, "+z": null, "-z": null }),
      { id: "top", type: p.taper >= 4 ? "post" : "flat", pos: [0, h, 0], normal: "+y" },
    ];
    if (p.taper === 0) socks.push(...boxSides(w, h, d));
    return withHullSockets(m, socks);
  },
});

function boxSides(w: number, h: number, d: number): PartSocket[] {
  return boxGridSockets(w, h, d, { "+y": null, "-y": null });
}
