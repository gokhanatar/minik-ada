import { defineRecipe } from "../../packages/geo/src/index";

// Mossy rock: round forest stone with a moss cover spread over its top and a small sprout beside it.
export default defineRecipe({
  id: "deco.nature.mossy_rock_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  tags: ["rock", "stone", "moss", "forest", "nature"],
  params: {
    sizeU: { min: 8, max: 12, step: 1, default: 10 },
  },
  build(g, p) {
    const stone = g.color("pebble", 3);
    const moss = g.color("grass", 3);
    const s = p.sizeU / 16;
    const rock = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.2), [s * 2.6, s * 2, s * 2.2]), 0.02, 4)), -s * 0.22), stone);
    const cap = g.at(g.paint(g.lumpy(g.scale(g.sphere(0.2), [s * 2.3, s * 0.7, s * 2]), 0.015, 6), moss), [0.02, s * 0.32, 0]);
    const sprout = g.lod(0) && g.at(g.paint(g.scale(g.sphere(0.05), [0.5, 1.5, 0.3]), moss), [s * 0.5, 0.06, s * 0.2], [0, 30, -20]);
    return g.merge(rock, cap, sprout);
  },
});
