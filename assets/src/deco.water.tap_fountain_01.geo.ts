import { defineRecipe } from "../../packages/geo/src/index";

// Standing tap fountain: chubby stone back slab, metal spout, a stone trough filled with water in front, running water.
export default defineRecipe({
  id: "deco.water.tap_fountain_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["fountain", "water", "stone", "tap"],
  params: {
    heightU: { min: 13, max: 16, step: 1, default: 14 },
  },
  build(g, p) {
    const stone = g.color("pebble", 2);
    const dark = g.color("pebble", 3);
    const metal = g.color("pebble", 4);
    const water = g.color("lagoon", 2);
    const H = p.heightU / 16;
    const stele = g.stand(g.paint(g.roundedBox([0.5, H - 0.08, 0.2], g.P2), stone), [0, 0, -0.2]);
    const cap = g.stand(g.paint(g.roundedBox([0.58, 0.1, 0.26], g.P1), dark), [0, H - 0.1, -0.2]);
    const trough = g.stand(g.paint(g.roundedBox([0.62, 0.26, 0.34], g.P2), dark), [0, 0, 0.1]);
    const pool = g.stand(g.paint(g.roundedBox([0.5, 0.06, 0.24], g.P1), water), [0, 0.22, 0.1]);
    const spoutY = 0.58;
    const spout = g.at(g.paint(g.capsule(0.035, 0.22), metal), [0, spoutY, -0.03], [90, 0, 0]);
    const stream = g.lod(1) && g.stand(g.paint(g.capsule(0.03, spoutY - 0.25), g.color("sky", 1)), [0, 0.25, 0.06]);
    return g.merge(stele, cap, trough, pool, spout, stream);
  },
});
