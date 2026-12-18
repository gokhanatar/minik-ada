import { defineRecipe } from "../../packages/geo/src/index";

// Mushroom ground lamp: short chubby stem, round cap glowing from beneath.
const CAPS = ["coral", "lilac", "honey"] as const;

export default defineRecipe({
  id: "deco.light.mushroom_ground_lamp_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["lamp", "light", "mushroom", "garden"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
    stemU: { min: 3, max: 5, step: 1, default: 4 },
  },
  build(g, p) {
    const capTone = CAPS[p.tone] ?? "coral";
    const cap = g.color(capTone, 2);
    const stemC = g.color("pebble", 1);
    const glow = g.emit("warm");
    const stemH = p.stemU / 16;
    const stem = g.stand(g.paint(g.cylinder(0.05, 0.075, stemH, g.P1), stemC), [0, 0, 0]);
    const hat = g.lathe([
      { p: [0, 0], c: glow },
      { p: [0.16, 0.01], r: g.P1 },
      { p: [0.19, 0.03], r: g.P1, c: cap },
      { p: [0.15, 0.1], r: g.P1 },
      { p: [0.06, 0.15], r: g.P1 },
      [0, 0.155],
    ]);
    const spots =
      g.lod(0) &&
      g.merge(
        g.at(g.paint(g.sphere(0.03), g.color(capTone, 1)), [0.08, stemH + 0.12, 0.04]),
        g.at(g.paint(g.sphere(0.025), g.color(capTone, 1)), [-0.06, stemH + 0.13, -0.05]),
      );
    let m = g.merge(stem, g.at(hat, [0, stemH - 0.01, 0]), spots);
    m = g.markLight(m, "glow", [0, stemH, 0]);
    return m;
  },
});
