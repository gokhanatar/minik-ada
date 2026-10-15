import { defineRecipe } from "../../packages/geo/src/index";

// Hibiskus: parlak yeşil yaprak tümseği, borazan biçimli iri tropik çiçekler, uzun sarı başçık.
export default defineRecipe({
  id: "deco.plant.hibiscus_bed_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["flower", "plant", "hibiscus", "tropical", "bed"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const leaf = g.color("grass", 3);
    const t = p.tone ? "apricot" : "coral";
    const petal = g.color(t, 2);
    const petalLight = g.color(t, 1);
    const pistil = g.color("honey", 2);
    const mound = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.24), [1.25, 0.7, 1.2]), 0.03, 4)), -0.06), leaf);
    const trumpet = g.lathe(
      [
        [0, 0],
        { p: [0.025, 0.02], smooth: true },
        { p: [0.11, 0.07], r: g.P1 },
        { p: [0.095, 0.075], smooth: true },
        [0, 0.04],
      ],
      { sectors: { count: 5, colors: [petal, petalLight] } },
    );
    const flower = (s: number) =>
      g.merge(g.scale(trumpet, s), g.lod(0) && g.stand(g.paint(g.capsule(0.012, 0.09), pistil), [0, 0.02, 0], [0, 0, 8]));
    return g.merge(
      g.at(mound, [0, 0.06, 0]),
      g.at(flower(1), [0.1, 0.2, 0.1], [-25, 0, -20]),
      g.at(flower(0.85), [-0.12, 0.21, -0.04], [10, 0, 25]),
      g.lod(0) && g.at(flower(0.7), [0.06, 0.18, -0.15], [30, 0, -5]),
    );
  },
});
