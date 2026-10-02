import { boxGridSockets, defineRecipe, roundRadius, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Platform: döşeme levhası (2 x 2 hücre, 4 U kalın). Boy, genişlik, kalınlık ve köşe yuvarlaklığı
// tutamaçlı. Alt köşelerde direk delikleri, üstte hücre ızgarası.
export default defineRecipe({
  id: "part.floor.platform_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["platform", "floor", "architecture"],
  params: {
    len: { min: 16, max: 96, step: 4, default: 32 },
    wid: { min: 16, max: 96, step: 4, default: 32 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
    round: { min: 0, max: 4, step: 1, default: 1 },
  },
  handles: { len: "length", wid: "width", thick: "height", round: "round" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid), T = um(p.thick);
    const m = g.stand(g.paint(g.roundedBox([L, T, W], roundRadius(p.round, Math.min(L, T, W))), g.color("clay", 2)), [0, 0, 0]);
    const cx = L / 2 - um(2), cz = W / 2 - um(2);
    const socks: PartSocket[] = [
      ...boxGridSockets(L, T, W, { "+x": "edge", "-x": "edge", "+z": "edge", "-z": "edge" }),
      { id: "hole_ne", type: "hole", pos: [cx, 0, -cz], normal: "-y" },
      { id: "hole_nw", type: "hole", pos: [-cx, 0, -cz], normal: "-y" },
      { id: "hole_se", type: "hole", pos: [cx, 0, cz], normal: "-y" },
      { id: "hole_sw", type: "hole", pos: [-cx, 0, cz], normal: "-y" },
    ];
    return withHullSockets(m, socks);
  },
});
