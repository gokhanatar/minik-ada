import { defineRecipe } from "../../packages/geo/src/index";

// Water stone: lumpy flat stone with its back showing above
// the water, a small baby stone and a patch of moss beside it.
export default defineRecipe({
  id: "deco.water.water_stone_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  tags: ["stone", "water", "rock"],
  params: {
    moss: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const stone = g.color("pebble", 2);
    const dark = g.color("pebble", 3);
    const big = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.2), [1.3, 0.6, 1]), 0.02, 3)), -0.03), stone);
    const pup = g.lod(1) && g.paint(g.flattenBase(g.scale(g.sphere(0.1), [1.2, 0.6, 1]), -0.02), dark);
    const moss = !!p.moss && g.lod(0) && g.paint(g.scale(g.sphere(0.07), [1.4, 0.35, 1.1]), g.color("grass", 3));
    return g.merge(g.stand(big, [0, 0, 0]), pup && g.stand(pup, [0.28, 0, 0.12]), moss && g.at(moss, [-0.04, 0.11, 0.02]));
  },
});
