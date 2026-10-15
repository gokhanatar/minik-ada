import { defineRecipe } from "../../packages/geo/src/index";

// Kaktüs saksısı: kısa kil saksı, tombul kapsül kaktüs, yan kollar ve tepede pembe çiçek.
export default defineRecipe({
  id: "deco.plant.cactus_pot_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["pot", "plant", "cactus", "tropical"],
  params: {
    arms: { min: 0, max: 2, step: 1, default: 2 },
  },
  build(g, p) {
    const terra = g.color("apricot", 3);
    const cactus = g.color("mint", 3);
    const bloom = g.color("apricot", 1);
    const pot = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.13, 0], r: g.P1 },
        { p: [0.15, 0.16], r: g.P1 },
        { p: [0.17, 0.17], r: g.P1 },
        { p: [0.17, 0.22], r: g.P1 },
        [0, 0.22],
      ]),
      terra,
    );
    const body = g.stand(g.paint(g.lumpy(g.capsule(0.1, 0.46), 0.006, 10), cactus), [0, 0.18, 0]);
    const arm = g.paint(g.capsule(0.05, 0.18), cactus);
    const arms = [];
    if (p.arms >= 1) arms.push(g.at(arm, [0.12, 0.42, 0], [0, 0, -20]));
    if (p.arms >= 2 && g.lod(1)) arms.push(g.at(arm, [-0.11, 0.36, 0.02], [0, 0, 24]));
    const flower = g.lod(0) && g.at(g.paint(g.scale(g.sphere(0.05), [1, 0.6, 1]), bloom), [0, 0.65, 0]);
    return g.merge(pot, body, ...arms, flower);
  },
});
