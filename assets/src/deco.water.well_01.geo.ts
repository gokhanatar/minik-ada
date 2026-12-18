import { defineRecipe } from "../../packages/geo/src/index";

// Well: segmented stone ring with water inside, wooden gable roof on two posts, pulley and bucket.
export default defineRecipe({
  id: "deco.water.well_01",
  kitVer: 1,
  sizeClass: "large",
  interactive: true,
  tags: ["well", "water", "stone"],
  params: {
    roof: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const stoneA = g.color("pebble", 2);
    const stoneB = g.color("pebble", 3);
    const rimC = g.color("pebble", 1);
    const water = g.color("lagoon", 2);
    const wood = g.color("clay", 3);
    const roofC = g.color("clay", 2);
    const ropeC = g.color("clay", 1);
    const ring = g.lathe(
      [
        [0, 0],
        { p: [0.52, 0], r: g.P1 },
        { p: [0.5, 0.55], r: g.P2, c: rimC },
        { p: [0.38, 0.55], r: g.P2, c: stoneB },
        { p: [0.38, 0.34], r: 0, c: water },
        [0, 0.34],
      ],
      { sectors: { count: 8, colors: [stoneA, stoneB] } },
    );
    if (!p.roof) return g.markInteraction(ring, "draw", "use", [0, 0, 0.75], 0);
    const postH = 1.25;
    const post = g.paint(g.roundedBox([0.08, postH, 0.08], g.P1), wood);
    const posts = g.merge(g.stand(post, [-0.45, 0.2, 0]), g.stand(post, [0.45, 0.2, 0]));
    const top = 0.2 + postH;
    const plank = g.paint(g.roundedBox([0.66, 0.06, 0.62], g.P1), roofC);
    const roof = g.merge(g.at(plank, [-0.26, top + 0.17, 0], [0, 0, 34]), g.at(plank, [0.26, top + 0.17, 0], [0, 0, -34]));
    const axle = g.at(g.paint(g.capsule(0.035, 0.98), wood), [0, top - 0.18, 0], [0, 0, 90]);
    let bucket = null;
    if (g.lod(1)) {
      const rope = g.at(g.paint(g.capsule(0.03, 0.4), ropeC), [0, top - 0.4, 0]);
      const pail = g.at(
        g.paint(g.cylinder(0.1, 0.08, 0.13, g.P1), wood),
        [0, top - 0.66, 0],
      );
      bucket = g.merge(rope, pail);
    }
    const m = g.merge(ring, posts, roof, axle, bucket);
    return g.markInteraction(m, "draw", "use", [0, 0, 0.75], 0);
  },
});
