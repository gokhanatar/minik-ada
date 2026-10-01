import { defineRecipe } from "../../packages/geo/src/index";

// Papatya benzeri çiçek: kapsül sap, iki yaprak, dilimli taç yaprak diski, bal rengi göbek.
export default defineRecipe({
  id: "deco.plant.flower_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  tags: ["flower", "plant"],
  params: {
    stemU: { min: 4, max: 7, step: 1, default: 5 },
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const stemC = g.color("grass", 3);
    const leafC = g.color("grass", 2);
    const tones = ["coral", "lilac", "sky"] as const;
    const petalTone = tones[p.tone] ?? "coral";
    const petal = g.color(petalTone, 2);
    const petalLight = g.color(petalTone, 1);
    const heart = g.color("honey", 2);
    const h = p.stemU / 16;
    const stem = g.stand(g.paint(g.capsule(0.03, h + 0.03), stemC), [0, 0, 0]);
    const leaf = g.paint(g.scale(g.sphere(0.07), [1.3, 0.32, 0.6]), leafC);
    const leaves = g.merge(
      g.at(leaf, [0.085, h * 0.35, 0], [0, 0, 22]),
      g.lod(1) && g.at(leaf, [-0.08, h * 0.55, 0.02], [0, 160, 22]),
    );
    const discNodes = g.arc([0, 0], 0.12, -90, 90);
    const disc = g.lod(1)
      ? g.lathe(discNodes, { sectors: { count: 10, colors: [petal, petalLight] } })
      : g.paint(g.lathe(discNodes), petal);
    const head = g.merge(
      g.at(g.scale(disc, [1, 0.32, 1]), [0, h, 0], [12, 0, 0]),
      g.at(g.paint(g.scale(g.sphere(0.045), [1, 0.7, 1]), heart), [0, h + 0.035, 0.008], [12, 0, 0]),
    );
    return g.merge(stem, leaves, head);
  },
});
