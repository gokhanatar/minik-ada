import { defineRecipe } from "../../packages/geo/src/index";

// Baykuş heykeli: kütük kaide üstünde yumurta gövdeli baykuş, iri bal rengi gözler, kulak tüyleri.
export default defineRecipe({
  id: "deco.statue.owl_statue_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["statue", "owl", "forest"],
  params: {
    heightU: { min: 9, max: 12, step: 1, default: 10 },
  },
  build(g, p) {
    const s = p.heightU / 10;
    const stone = g.color("pebble", 2);
    const dark = g.color("pebble", 3);
    const stump = g.color("clay", 3);
    const eye = g.color("honey", 2);
    const H = 0.16;
    const ped = g.stand(g.paint(g.cylinder(0.17, 0.2, H, g.P1), stump), [0, 0, 0]);
    const body = g.stand(g.paint(g.scale(g.sphere(0.15), [1, 1.35 * s, 0.95]), stone), [0, H, 0]);
    const top = H + 0.4 * s;
    const eyeM = g.paint(g.scale(g.sphere(0.05), [1, 1, 0.5]), eye);
    const eyes = g.merge(g.at(eyeM, [-0.06, top - 0.1, 0.12]), g.at(eyeM, [0.06, top - 0.1, 0.12]));
    const pupil = g.paint(g.sphere(0.02), dark);
    const pupils = g.lod(0) && g.merge(g.at(pupil, [-0.06, top - 0.1, 0.145]), g.at(pupil, [0.06, top - 0.1, 0.145]));
    const beak = g.at(g.paint(g.cone(0.025, 0.06, g.P1), eye), [0, top - 0.16, 0.14], [180, 0, 0]);
    const tuft = g.paint(g.cone(0.045, 0.1, g.P1), stone);
    const tufts = g.merge(g.at(tuft, [-0.08, top - 0.02, 0], [0, 0, 20]), g.at(tuft, [0.08, top - 0.02, 0], [0, 0, -20]));
    const wing = g.paint(g.scale(g.sphere(0.07), [0.45, 1.3, 0.9]), dark);
    const wings = g.lod(1) && g.merge(g.at(wing, [-0.14, H + 0.18 * s, 0]), g.at(wing, [0.14, H + 0.18 * s, 0]));
    return g.merge(ped, body, eyes, pupils, beak, tufts, wings);
  },
});
