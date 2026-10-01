import { defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Tabela levhası: koyu arka levha üstünde açık pano (Resim Tahtası yüzeyi). Biçim: duvar plakası /
// tek direkli / iki direkli. Boy ve yükseklik tutamaçlı.
export default defineRecipe({
  id: "part.trim.sign_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["sign", "board", "trim"],
  params: {
    len: { min: 12, max: 48, step: 4, default: 20 },
    wid: { min: 8, max: 32, step: 4, default: 12 },
    kind: { min: 0, max: 2, step: 1, default: 1 },
  },
  handles: { len: "length", wid: "width" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid);
    const y0 = p.kind === 0 ? 0 : um(12);
    const back = g.stand(g.paint(g.roundedBox([L + um(1), W + um(1), um(1)], g.P1), g.color("clay", 3)), [0, y0, -um(0.5)]);
    const board = g.stand(g.paint(g.roundedBox([L, W, um(1)], g.P1), g.color("honey", 1)), [0, y0 + um(0.5), um(0.5)]);
    const parts: Mesh[] = [back, board];
    const xs = p.kind === 1 ? [0] : p.kind === 2 ? [-L / 2 + um(2), L / 2 - um(2)] : [];
    const post = g.paint(g.cylinder(um(1), um(1), y0 + W * 0.6, g.P1), g.color("clay", 4));
    for (const x of xs) parts.push(g.stand(post, [x, 0, -um(1.5)]));
    const H = y0 + W + um(1);
    const socks: PartSocket[] = [
      { id: "back", type: "flat", pos: [0, y0 + W / 2, -um(1)], normal: "-z" },
      { id: "top", type: "flat", pos: [0, H, -um(0.5)], normal: "+y" },
      ...(xs.length ? xs : [0]).map((x, i): PartSocket => ({ id: i ? `bottom${i}` : "bottom", type: xs.length ? "post" : "flat", pos: [x, 0, xs.length ? -um(1.5) : -um(0.5)], normal: "-y" })),
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
