import { defineRecipe } from "../../packages/geo/src/index";

// Rock: lumpy superellipsoid with a flat-sitting base and a small pebble beside it.
export default defineRecipe({
  id: "deco.nature.rock_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  tags: ["rock", "stone", "nature"],
  params: {
    sizeU: { min: 10, max: 16, step: 1, default: 13 },
    pebble: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const s = p.sizeU / 16;
    const stone = g.color("pebble", 2);
    const dark = g.color("pebble", 3);
    const ry = s * 0.36;
    let rock = g.superellipsoid([s * 0.5, ry, s * 0.42], 0.55, 0.75);
    rock = g.asym(g.lumpy(rock, 0.035, 2.2), 0.04);
    rock = g.paint(g.flattenBase(rock, -ry * 0.72), stone);
    let small = null;
    if (p.pebble) {
      const pb = g.flattenBase(g.lumpy(g.superellipsoid([0.07, 0.05, 0.06], 0.6, 0.8), 0.008, 9), -0.03);
      small = g.at(g.paint(pb, dark), [s * 0.5, -ry * 0.72 + 0.03, s * 0.3]);
    }
    return g.merge(rock, small);
  },
});
