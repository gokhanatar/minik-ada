import { defineRecipe } from "../../packages/geo/src/index";

// Knit pouf: fairly tall chubby cylinder with segmented knit lines and a button on top.
export default defineRecipe({
  id: "deco.seat.knit_pouf_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["pouf", "seat", "knit", "fabric"],
  params: {
    heightU: { min: 5, max: 6, step: 1, default: 5 },
  },
  build(g, p) {
    const light = g.color("mint", 2);
    const dark = g.color("mint", 3);
    const H = p.heightU / 16;
    const body = g.lathe(
      [
        [0, 0],
        { p: [0.2, 0], r: g.P2 },
        { p: [0.25, H * 0.5], r: g.P2 },
        { p: [0.21, H], r: g.P2 },
        [0, H - 0.01],
      ],
      { sectors: { count: 8, colors: [light, dark] } },
    );
    const button = g.lod(0) && g.stand(g.paint(g.scale(g.sphere(0.04), [1, 0.5, 1]), dark), [0, H - 0.02, 0]);
    const m = g.merge(body, button);
    return g.markInteraction(m, "seat", "sit", [0, H, 0], 0);
  },
});
