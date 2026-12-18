import { defineRecipe } from "../../packages/geo/src/index";

// Large flat boulder: wide, low, lumpy stone; optionally a small second stone on top.
export default defineRecipe({
  id: "deco.nature.flat_boulder_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["rock", "stone", "boulder", "nature"],
  params: {
    sizeU: { min: 16, max: 22, step: 2, default: 20 },
    stack: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const stone = g.color("pebble", 2);
    const dark = g.color("pebble", 3);
    const s = p.sizeU / 16;
    const ry = 0.26;
    let rock = g.superellipsoid([s * 0.5, ry, s * 0.38], 0.45, 0.7);
    rock = g.paint(g.flattenBase(g.asym(g.lumpy(rock, 0.04, 1.8), 0.04), -ry * 0.7), stone);
    let top = null;
    if (p.stack) {
      const t = g.superellipsoid([0.22, 0.12, 0.18], 0.5, 0.75);
      top = g.at(g.paint(g.flattenBase(g.lumpy(t, 0.015, 4), -0.08), dark), [s * 0.12, ry - 0.02, -0.04], [0, 25, 0]);
    }
    return g.merge(rock, top);
  },
});
