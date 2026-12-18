import { defineRecipe } from "../../packages/geo/src/index";

// Bird bath: shallow water basin on a slim-waisted stone pedestal, a chubby sparrow perched on the rim.
export default defineRecipe({
  id: "deco.water.bird_bath_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["birdbath", "water", "stone", "bird"],
  params: {
    bird: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const stone = g.color("pebble", 2);
    const rim = g.color("pebble", 1);
    const water = g.color("lagoon", 2);
    const bath = g.lathe([
      { p: [0, 0], c: stone },
      { p: [0.2, 0], r: g.P1 },
      { p: [0.2, 0.07], r: g.P1 },
      { p: [0.07, 0.14], smooth: true },
      { p: [0.07, 0.52], smooth: true },
      { p: [0.32, 0.66], r: g.P1 },
      { p: [0.32, 0.71], r: g.P1, c: rim },
      { p: [0.26, 0.71], r: g.P1, c: stone },
      { p: [0.26, 0.66], r: 0, c: water },
      [0, 0.66],
    ], { segments: g.detail === 0 ? 12 : 6 });
    let bird = null;
    if (p.bird && g.lod(1)) {
      const feather = g.color("apricot", 2);
      const body = g.paint(g.scale(g.sphere(0.06), [1.3, 1, 1]), feather);
      const head = g.paint(g.sphere(0.04), feather);
      bird = g.merge(g.at(body, [0.28, 0.76, 0]), g.at(head, [0.33, 0.83, 0]));
    }
    return g.merge(bath, bird);
  },
});
