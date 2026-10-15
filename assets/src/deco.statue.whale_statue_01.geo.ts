import { defineRecipe } from "../../packages/geo/src/index";

// Balina heykeli: dalga kaidesinden sıçrayan tombul balina, kalkık kuyruk, tepede su fıskiyesi.
export default defineRecipe({
  id: "deco.statue.whale_statue_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["statue", "whale", "sea", "tropical"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
    spout: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const body = g.color(p.tone ? "sky" : "lagoon", 2);
    const belly = g.color("pebble", 1);
    const wave = g.color("lagoon", 3);
    const ped = g.stand(g.paint(g.cylinder(0.24, 0.27, 0.12, g.P1), wave), [0, 0, 0]);
    const torso = g.at(g.paint(g.scale(g.sphere(0.2), [1.45, 0.95, 0.95]), body), [0.02, 0.3, 0], [0, 0, 12]);
    const bellyM = g.lod(1) && g.at(g.paint(g.scale(g.sphere(0.15), [1.4, 0.6, 0.8]), belly), [0.04, 0.22, 0], [0, 0, 12]);
    const fluke = g.extrude(
      [
        [-0.04, 0],
        [0.04, 0],
        [0.17, 0.1],
        [0.06, 0.08],
        [0, 0.03],
        [-0.06, 0.08],
        [-0.17, 0.1],
      ],
      0.05,
      { bevel: g.P1 },
    );
    const tail = g.at(g.paint(fluke, body), [-0.36, 0.46, 0], [90, 0, 60]);
    const stalk = g.at(g.paint(g.capsule(0.07, 0.24), body), [-0.26, 0.36, 0], [0, 0, 55]);
    const fin = g.paint(g.scale(g.sphere(0.06), [1.4, 0.4, 0.8]), body);
    const fins = g.merge(g.at(fin, [0.08, 0.2, 0.17], [0, 30, -20]), g.at(fin, [0.08, 0.2, -0.17], [0, -30, -20]));
    const sp = p.spout && g.lod(1) ? g.at(g.paint(g.scale(g.sphere(0.06), [1, 1.5, 1]), belly), [0.12, 0.58, 0]) : null;
    return g.merge(ped, torso, bellyM, stalk, tail, fins, sp);
  },
});
