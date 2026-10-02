import { defineRecipe, LIMITED_Q, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Bulut (sihirli destek): kabarık topaklı süperelipsoit; üstü ve altı düzleştirilmiş. Üst yüzeye
// parça konur (düz soket), alta bir şey asılır (askı soketi). Kendinden destekli. Ölçek LIMITED.
export default defineRecipe({
  id: "part.magic.cloud_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["cloud", "magic", "float"],
  params: { q: LIMITED_Q },
  build(g, p) {
    const f = p.q / 4;
    const rx = um(16 * f), ry = um(7 * f), rz = um(10 * f);
    const puffy = g.lumpy(g.superellipsoid([rx, ry, rz], 0.7, 0.8), um(1.2 * f), 1.6 / f);
    const lo = -ry * 0.55, hi = ry * 0.7;
    const flat = g.warp(puffy, (q) => [q[0], Math.min(hi, Math.max(lo, q[1])), q[2]]);
    const m = g.stand(g.paint(flat, g.color("pebble", 1)), [0, 0, 0]);
    const socks: PartSocket[] = [
      { id: "top", type: "flat", pos: [0, hi - lo, 0], normal: "+y" },
      { id: "hang", type: "hang", pos: [0, 0, 0], normal: "-y" },
    ];
    return withHullSockets(m, socks);
  },
});
