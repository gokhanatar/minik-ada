import { defineRecipe } from "../../packages/geo/src/index";

// Driftwood: sea-bleached, curving branch lying on its side with a short forked arm.
export default defineRecipe({
  id: "deco.nature.driftwood_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["log", "wood", "driftwood", "beach", "tropical", "nature"],
  params: {
    curve: { min: 20, max: 40, step: 10, default: 30 },
  },
  build(g, p) {
    const pale = g.color("pebble", 1);
    const grain = g.color("honey", 1);
    const main = g.paint(g.bend(g.capsule(0.07, 0.9), p.curve, { axis: "y", toward: "z" }), pale);
    const lying = g.rotate(main, [0, 0, 90]);
    const fork = g.at(g.paint(g.capsule(0.045, 0.34), grain), [0.12, 0.08, 0.12], [90, 40, 0]);
    const knot = g.lod(0) && g.at(g.paint(g.sphere(0.05), grain), [-0.2, 0.1, 0.02]);
    return g.merge(lying, g.lod(1) && fork, knot);
  },
});
