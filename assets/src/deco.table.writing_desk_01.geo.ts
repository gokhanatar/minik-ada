import { defineRecipe } from "../../packages/geo/src/index";

// Writing desk: wide top, a drawer block on one side, a leg on the other.
export default defineRecipe({
  id: "deco.table.writing_desk_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["table", "desk", "wood", "surface"],
  params: {
    widthU: { min: 18, max: 24, step: 2, default: 20 },
    drawer: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const D = 0.55;
    const H = 0.55;
    const top = g.color("honey", 2);
    const wood = g.color("clay", 3);
    const slab = g.stand(g.paint(g.roundedBox([W, 0.06, D], g.P1), top), [0, H - 0.06, 0]);
    const block = g.stand(g.paint(g.roundedBox([0.34, H - 0.06, D - 0.06], g.P1), wood), [-W / 2 + 0.2, 0, 0]);
    const knob = !!p.drawer && g.lod(1) && g.at(g.paint(g.cylinder(0.025, 0.025, 0.03, g.P1), g.color("pebble", 4)), [-W / 2 + 0.2, 0.38, D / 2 - 0.02], [90, 0, 0]);
    const leg = g.paint(g.cylinder(0.03, 0.035, H - 0.06, g.P1), wood);
    const legs = g.merge(g.stand(leg, [W / 2 - 0.08, 0, D / 2 - 0.08]), g.stand(leg, [W / 2 - 0.08, 0, -D / 2 + 0.08]));
    const m = g.merge(slab, block, knob, legs);
    return g.markSurface(m, "top", [0, H, 0], [W - 0.1, D - 0.1]);
  },
});
