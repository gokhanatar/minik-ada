import { defineRecipe } from "../../packages/geo/src/index";

// Yemek masası: dikdörtgen kalın tabla, dört ayak ve üstte örtü şeridi.
export default defineRecipe({
  id: "deco.table.dining_table_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["table", "dining", "wood", "surface"],
  params: {
    widthU: { min: 22, max: 30, step: 2, default: 26 },
    runner: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const D = 0.7;
    const H = 0.55;
    const top = g.color("honey", 2);
    const wood = g.color("clay", 3);
    const slab = g.stand(g.paint(g.roundedBox([W, 0.07, D], g.P1), top), [0, H - 0.07, 0]);
    const leg = g.paint(g.cylinder(0.04, 0.05, H - 0.07, g.P1), wood);
    const lx = W / 2 - 0.1, lz = D / 2 - 0.1;
    const legs = g.merge(g.stand(leg, [-lx, 0, -lz]), g.stand(leg, [lx, 0, -lz]), g.stand(leg, [-lx, 0, lz]), g.stand(leg, [lx, 0, lz]));
    const runner = !!p.runner && g.at(g.paint(g.plate(g.rect(W - 0.2, 0.22), 0.01), g.color("coral", 2)), [0, H + 0.005, 0], [90, 0, 0]);
    const m = g.merge(slab, legs, runner);
    return g.markSurface(m, "top", [0, H, 0], [W - 0.1, D - 0.1]);
  },
});
