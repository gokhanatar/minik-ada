import { defineRecipe } from "../../packages/geo/src/index";

// Fountain with a stone basin: wide segmented stone basin, second
// bowl on a column in the middle, water spouting from the top.
export default defineRecipe({
  id: "deco.water.stone_fountain_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["fountain", "water", "stone", "pool"],
  params: {
    tiers: { min: 1, max: 2, step: 1, default: 2 },
  },
  build(g, p) {
    const stoneA = g.color("pebble", 2);
    const stoneB = g.color("pebble", 3);
    const rim = g.color("pebble", 1);
    const water = g.color("lagoon", 2);
    const spray = g.color("sky", 1);
    const pool = g.lathe(
      [
        [0, 0],
        { p: [0.9, 0], r: g.P1 },
        { p: [0.88, 0.36], r: g.P1, c: rim },
        { p: [0.74, 0.36], r: g.P1, c: stoneB },
        { p: [0.74, 0.24], r: 0, c: water },
        [0, 0.24],
      ],
      { sectors: { count: 8, colors: [stoneA, stoneB] } },
    );
    const column = g.stand(g.paint(g.cylinder(0.1, 0.14, 0.5, g.P1), stoneA), [0, 0.2, 0]);
    let bowl = null;
    let jetY = 0.7;
    if (p.tiers > 1) {
      bowl = g.stand(
        g.lathe([
          { p: [0, 0], c: stoneA },
          { p: [0.12, 0], r: g.P1 },
          { p: [0.34, 0.15], r: g.P1 },
          { p: [0.3, 0.19], r: g.P1, c: rim },
          { p: [0.28, 0.13], r: 0, c: water },
          [0, 0.13],
        ], { segments: g.detail === 0 ? 12 : 6 }),
        [0, 0.68, 0],
      );
      jetY = 0.81;
    }
    const jet = g.lod(1) && g.stand(g.paint(g.capsule(0.045, 0.26), spray), [0, jetY, 0]);
    return g.merge(pool, column, bowl, jet);
  },
});
