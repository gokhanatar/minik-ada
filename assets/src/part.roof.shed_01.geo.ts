import { cellCenters, DEG, defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Tek eğimli çatı: yüksek kenarı -x'te dik gövde ve tek kiremit levhası; saçak alçak kenarda.
// Boy, genişlik, eğim ve saçak tutamaçlı; tepe 96 U'yu aşarsa eğim geri çekilir.
export default defineRecipe({
  id: "part.roof.shed_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["roof", "shed", "architecture"],
  params: {
    len: { min: 16, max: 96, step: 4, default: 32 },
    wid: { min: 16, max: 96, step: 4, default: 32 },
    pitch: { min: 15, max: 60, step: 15, default: 30 },
    over: { min: 0, max: 8, step: 2, default: 2 },
  },
  handles: { len: "length", wid: "width", pitch: "pitch", over: "length" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid), O = um(p.over), tr = um(2);
    const Wb = W + O;
    let S = p.pitch;
    while (S > 15 && Wb * Math.tan(S * DEG) + tr > um(96)) S -= 15;
    const s = S * DEG;
    const hb = Wb * Math.tan(s);
    const body = g.paint(g.wedge([Wb, hb, L], 0, { bevel: g.P1 }), g.color("pebble", 1));
    const sl = Wb / Math.cos(s);
    const slab = g.paint(g.roundedBox([sl, tr, L + 2 * O], g.P1), g.color("coral", 3));
    const roof = g.at(slab, [(Math.sin(s) * tr) / 2, hb / 2 + (Math.cos(s) * tr) / 2, 0], [0, 0, -S]);
    const zs = cellCenters(L, 2);
    const back = -Wb / 2 + um(2), front = -Wb / 2 + W - um(2);
    const socks: PartSocket[] = [
      ...zs.flatMap((z, i): PartSocket[] => [
        { id: `wall_back${i}`, type: "edge", pos: [back, 0, z], normal: "-y" },
        { id: `wall_front${i}`, type: "edge", pos: [front, 0, z], normal: "-y" },
        { id: `back${i}`, type: "flat", pos: [-Wb / 2, hb / 2, z], normal: "-x" },
      ]),
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
    ];
    return withHullSockets(g.merge(body, roof), socks);
  },
});
