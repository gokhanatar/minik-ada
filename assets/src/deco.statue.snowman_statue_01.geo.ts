import { defineRecipe } from "../../packages/geo/src/index";

// Kardan adam: üç tuz-beyaz top, havuç burun, atkı, isteğe bağlı silindir şapka.
export default defineRecipe({
  id: "deco.statue.snowman_statue_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["statue", "snowman", "winter"],
  params: {
    hat: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const snow = g.color("pebble", 1);
    const shade = g.color("pebble", 2);
    const carrot = g.color("apricot", 2);
    const scarf = g.color("coral", 2);
    const hatC = g.color("coral", 4);
    const bottom = g.stand(g.paint(g.sphere(0.22), snow), [0, 0, 0]);
    const mid = g.at(g.paint(g.sphere(0.16), snow), [0, 0.52, 0]);
    const head = g.at(g.paint(g.sphere(0.115), snow), [0, 0.78, 0]);
    const nose = g.at(g.paint(g.cone(0.025, 0.1, g.P1), carrot), [0, 0.78, 0.15], [90, 0, 0]);
    const scarfM = g.at(g.paint(g.torus(0.1, 0.035), scarf), [0, 0.66, 0]);
    const tail = g.lod(1) && g.at(g.paint(g.roundedBox([0.07, 0.16, 0.03], g.P1), scarf), [0.07, 0.58, 0.1], [0, 0, 10]);
    const btn = g.paint(g.sphere(0.022), shade);
    const buttons = g.lod(0) && g.at(btn, [0, 0.52, 0.16]);
    const hatM = p.hat
      ? g.merge(
          g.at(g.paint(g.cylinder(0.13, 0.13, 0.03, g.P1), hatC), [0, 0.88, 0]),
          g.stand(g.paint(g.cylinder(0.085, 0.09, 0.15, g.P1), hatC), [0, 0.89, 0]),
        )
      : null;
    return g.merge(bottom, mid, head, nose, scarfM, tail, buttons, hatM);
  },
});
