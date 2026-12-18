import { defineRecipe } from "../../packages/geo/src/index";

// Beanbag pouf: wide chubby body with a seat hollow in the middle and a slightly raised back.
const TONES = ["apricot", "sky", "grass"] as const;

export default defineRecipe({
  id: "deco.seat.beanbag_pouf_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["beanbag", "seat", "fabric"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tone = TONES[p.tone] ?? "apricot";
    const main = g.color(tone, 2);
    const shade = g.color(tone, 3);
    const body = g.lathe([
      { p: [0, 0], c: shade },
      { p: [0.3, 0], r: g.P2 },
      { p: [0.38, 0.14], r: g.P3, c: main },
      { p: [0.3, 0.38], r: g.P3 },
      { p: [0.14, 0.34], r: g.P2 },
      [0, 0.3],
    ]);
    const shaped = g.warp(body, ([x, y, z]) => [x, y + Math.max(0, -z) * (y / 0.38) * 0.35, z]);
    const seam = g.lod(0) && g.stand(g.paint(g.scale(g.sphere(0.05), [1, 0.5, 1]), shade), [0, 0.29, 0.02]);
    const m = g.merge(shaped, seam);
    return g.markInteraction(m, "seat", "sit", [0, 0.32, 0.04], 0);
  },
});
