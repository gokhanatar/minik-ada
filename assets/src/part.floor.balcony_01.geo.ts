import { cellCenters, defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Çıkma döşeme: duvardan (-z) taşan levha ve altında üçgen konsollar. Boy, derinlik, kalınlık ve
// konsol adedi tutamaçlı. Arka yüz duvara ray soketiyle tutunur.
export default defineRecipe({
  id: "part.floor.balcony_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["balcony", "ledge", "floor", "architecture"],
  params: {
    len: { min: 16, max: 96, step: 4, default: 32 },
    wid: { min: 8, max: 32, step: 4, default: 16 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
    count: { min: 2, max: 8, step: 1, default: 2 },
  },
  handles: { len: "length", wid: "width", thick: "height", count: "steps" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid), T = um(p.thick);
    const hb = Math.max(um(4), 0.6 * W);
    const slab = g.stand(g.paint(g.roundedBox([L, T, W], g.P1), g.color("clay", 2)), [0, hb, 0]);
    const bl = 0.7 * W;
    // kama: dik yüz -x, ters çevrilip (üst yatay) -90 yaw ile dik yüz duvara (-z) bakar
    const bracket = g.rotate(g.mirror(g.wedge([bl, hb, um(2)], 0, { bevel: g.P1 }), "y"), [0, -90, 0]);
    const br = g.paint(bracket, g.color("clay", 3));
    const span = L - um(4);
    const n = Math.max(2, Math.min(p.count, Math.floor(span / um(3)) + 1));
    const zc = -W / 2 + bl / 2;
    const brackets = Array.from({ length: n }, (_, i) => g.stand(br, [-span / 2 + (span * i) / (n - 1), 0, zc]));
    const H = hb + T;
    const socks: PartSocket[] = [
      ...cellCenters(L, 4).map((x, i): PartSocket => ({ id: i ? `top${i}` : "top", type: "flat", pos: [x, H, 0], normal: "+y" })),
      { id: "back", type: "rail", pos: [0, hb + T / 2, -W / 2], normal: "-z" },
      { id: "front", type: "edge", pos: [0, hb + T / 2, W / 2], normal: "+z" },
      { id: "end_e", type: "edge", pos: [L / 2, hb + T / 2, 0], normal: "+x" },
      { id: "end_w", type: "edge", pos: [-L / 2, hb + T / 2, 0], normal: "-x" },
    ];
    return withHullSockets(g.merge(slab, ...brackets), socks);
  },
});
