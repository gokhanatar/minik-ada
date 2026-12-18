import { defineRecipe } from "../../packages/geo/src/index";

// Wooden bridge section (1 cell, along x): two load-bearing beams, four cross planks, low railings on both sides.
export default defineRecipe({
  id: "deco.bridge.wood_bridge_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["bridge", "wood", "line", "cell", "bridge_wood"],
  params: {
    rails: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const deckA = g.color("clay", 2);
    const deckB = g.color("apricot", 2);
    const beam = g.color("clay", 3);
    const stringer = (z: number) => g.stand(g.paint(g.roundedBox([1, 0.1, 0.1], g.P1), beam), [0, 0, z]);
    const plank = (x: number, c: typeof deckA) => g.stand(g.paint(g.roundedBox([0.235, 0.07, 0.92], g.P1), c), [x, 0.09, 0]);
    const deck = g.merge(plank(-0.375, deckA), plank(-0.125, deckB), plank(0.125, deckA), plank(0.375, deckB));
    let rails = null;
    if (p.rails) {
      const post = g.paint(g.roundedBox([0.08, 0.42, 0.08], g.P1), beam);
      const bar = g.paint(g.roundedBox([1, 0.07, 0.07], g.P1), deckA);
      rails = g.merge(
        g.stand(post, [0, 0.15, 0.42]),
        g.stand(post, [0, 0.15, -0.42]),
        g.stand(bar, [0, 0.52, 0.42]),
        g.stand(bar, [0, 0.52, -0.42]),
      );
    }
    return g.merge(stringer(0.3), stringer(-0.3), deck, rails);
  },
});
