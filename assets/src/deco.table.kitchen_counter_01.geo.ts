import { defineRecipe } from "../../packages/geo/src/index";

// Kitchen counter: cabinet body with doors, stone countertop, sink and tap on one side, stove burners on the other.
export default defineRecipe({
  id: "deco.table.kitchen_counter_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["counter"],
  tags: ["counter", "kitchen", "surface"],
  params: {
    widthU: { min: 16, max: 22, step: 2, default: 18 },
    stove: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const cab = g.color("clay", 2);
    const door = g.color("lagoon", 2);
    const stone = g.color("pebble", 1);
    const steel = g.color("pebble", 3);
    const H = 0.66;
    const body = g.stand(g.paint(g.roundedBox([W, H - 0.08, 0.52], g.P1), cab), [0, 0, 0]);
    const top = g.stand(g.paint(g.roundedBox([W + 0.04, 0.08, 0.58], g.P1), stone), [0, H - 0.08, 0.01]);
    const panel = g.paint(g.roundedBox([W / 2 - 0.08, 0.4, 0.08], g.P1), door);
    const doors = g.merge(g.at(panel, [-W / 4, 0.3, 0.25]), g.at(panel, [W / 4, 0.3, 0.25]));
    const sink = g.at(g.paint(g.roundedBox([0.34, 0.08, 0.3], g.P1), steel), [-W / 4, H - 0.03, 0.02]);
    const tap = g.lod(1) && g.stand(g.paint(g.capsule(0.025, 0.2), steel), [-W / 4, H, -0.2], [20, 0, 0]);
    let burners = null;
    if (p.stove) {
      const b = g.paint(g.cylinder(0.08, 0.08, 0.08, g.P1), steel);
      burners = g.merge(g.at(b, [W / 4 - 0.1, H - 0.03, 0.05]), g.lod(1) && g.at(b, [W / 4 + 0.1, H - 0.03, -0.08]));
    }
    const m = g.merge(body, top, doors, sink, tap, burners);
    return g.markSurface(m, "top", [0, H, 0], [W - 0.06, 0.5]);
  },
});
