import { defineRecipe } from "../../packages/geo/src/index";

// Wicker armchair: round wicker body, curved wall wrapping the back and sides, chubby cushion.
export default defineRecipe({
  id: "deco.seat.wicker_armchair_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["armchair", "seat", "wicker"],
  params: {
    backU: { min: 5, max: 7, step: 1, default: 6 },
  },
  build(g, p) {
    const wicker = g.color("honey", 2);
    const weave = g.color("honey", 3);
    const pad = g.color("coral", 2);
    const backH = p.backU / 16;
    const base = g.lathe([
      { p: [0, 0], c: weave },
      { p: [0.22, 0], r: g.P1 },
      { p: [0.3, 0.24], r: g.P1, c: wicker },
      { p: [0.3, 0.3], r: g.P1 },
      [0, 0.3],
    ]);
    const outline = [...g.arcPath([0, 0], 0.32, -25, 205), ...g.arcPath([0, 0], 0.23, 205, -25)];
    const wall = g.stand(g.rotate(g.paint(g.extrude(outline, backH), wicker), [-90, 0, 0]), [0, 0.28, 0]);
    const cushion = g.stand(g.paint(g.cylinder(0.24, 0.25, 0.09, g.P1), pad), [0, 0.28, 0.02]);
    const m = g.merge(base, wall, cushion);
    return g.markInteraction(m, "seat", "sit", [0, 0.37, 0.06], 0);
  },
});
