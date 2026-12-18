import { boxGridSockets, defineRecipe, roundRadius, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Plinth: two-tier chamfered base; post hole in the top center. Length, width, height and corner
// rounding have handles.
export default defineRecipe({
  id: "part.post.base_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["base", "plinth", "pedestal", "architecture"],
  params: {
    len: { min: 4, max: 96, step: 4, default: 16 },
    wid: { min: 4, max: 96, step: 4, default: 16 },
    hgt: { min: 2, max: 32, step: 2, default: 4 },
    round: { min: 0, max: 4, step: 1, default: 1 },
  },
  handles: { len: "length", wid: "width", hgt: "height", round: "round" },
  build(g, p) {
    const L = um(p.len), W = um(p.wid), H = um(p.hgt);
    const stone = g.color("pebble", 2);
    const tiers = L > um(4) && W > um(4) && H >= um(4);
    const parts: Mesh[] = [];
    if (tiers) {
      const h1 = H / 2;
      parts.push(g.stand(g.paint(g.roundedBox([L, h1, W], roundRadius(p.round, Math.min(L, h1, W))), stone), [0, 0, 0]));
      const L2 = L - um(2), W2 = W - um(2);
      parts.push(g.stand(g.paint(g.roundedBox([L2, H - h1, W2], roundRadius(p.round, Math.min(L2, H - h1, W2))), g.color("pebble", 1)), [0, h1, 0]));
    } else {
      parts.push(g.stand(g.paint(g.roundedBox([L, H, W], roundRadius(p.round, Math.min(L, H, W))), stone), [0, 0, 0]));
    }
    const lowH = tiers ? H / 2 : H;
    const socks: PartSocket[] = [
      { id: "hole", type: "hole", pos: [0, H, 0], normal: "+y" },
      ...boxGridSockets(tiers ? L - um(2) : L, H, tiers ? W - um(2) : W, { "-y": null, "+x": null, "-x": null, "+z": null, "-z": null }),
      ...boxGridSockets(L, lowH, W, { "+y": null }),
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
