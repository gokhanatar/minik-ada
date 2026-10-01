import { defineRecipe } from "../../packages/geo/src/index";

// Saksı: dudaklı pişmiş toprak gövde, koyu toprak yüzeyi, içinde yumrulu küçük bitki.
export default defineRecipe({
  id: "deco.plant.pot_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["pot", "plant", "clay"],
  params: {
    plant: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const terra = g.color("apricot", 3);
    const rim = g.color("apricot", 2);
    const soil = g.color("clay", 4);
    const leaf = g.color("grass", 2);
    const pot = g.lathe([
      { p: [0, 0], c: terra },
      { p: [0.13, 0], r: g.P1 },
      { p: [0.165, 0.2], r: g.P1 },
      { p: [0.19, 0.215], r: g.P1, c: rim },
      { p: [0.19, 0.3], r: g.P1 },
      { p: [0.15, 0.3], r: g.P1 },
      { p: [0.148, 0.27], c: soil },
      [0, 0.27],
    ]);
    let plant = null;
    if (p.plant) {
      const bush = g.at(g.paint(g.lumpy(g.scale(g.sphere(0.15), [1, 0.85, 1]), 0.02, 6), leaf), [0, 0.38, 0]);
      const sprout = g.paint(g.scale(g.sphere(0.07), [0.6, 1.4, 0.35]), leaf);
      plant = g.merge(
        bush,
        g.lod(1) && g.at(sprout, [0.09, 0.5, 0.02], [0, 0, -25]),
        g.lod(1) && g.at(sprout, [-0.08, 0.52, -0.03], [0, 40, 22]),
      );
    }
    return g.merge(pot, plant);
  },
});
