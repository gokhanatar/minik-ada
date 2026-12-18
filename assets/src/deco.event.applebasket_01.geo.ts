import { defineRecipe } from "../../packages/geo/src/index";

// Apple basket: wicker lathe basket with red apples spilling over the rim (Harvest Festival).
export default defineRecipe({
  id: "deco.event.applebasket_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["basket", "apple", "harvest", "autumn"],
  params: {
    apples: { min: 2, max: 3, step: 1, default: 3 },
  },
  build(g, p) {
    const wicker = g.color("clay", 2);
    const rim = g.color("clay", 3);
    const apple = g.color("coral", 2);
    const basket = g.lathe([
      { p: [0, 0], c: wicker },
      { p: [0.15, 0], r: g.P1 },
      { p: [0.19, 0.18], r: g.P1, c: rim },
      { p: [0.16, 0.19], r: g.P1, c: wicker },
      [0, 0.17],
    ]);
    const a = g.paint(g.sphere(0.07), apple);
    const spots: [number, number, number][] = [
      [0.05, 0.2, 0.03],
      [-0.06, 0.2, -0.02],
      [0.0, 0.22, -0.07],
    ];
    const fruit = g.lod(1) ? g.merge(...spots.slice(0, p.apples).map((s) => g.at(a, s))) : null;
    return g.merge(basket, fruit);
  },
});
