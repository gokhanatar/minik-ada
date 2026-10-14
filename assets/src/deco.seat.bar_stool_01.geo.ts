import { defineRecipe } from "../../packages/geo/src/index";

// Bar taburesi: yuvarlak minder, ince metal gövde, alt halka ve geniş taban.
export default defineRecipe({
  id: "deco.seat.bar_stool_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["stool", "seat", "bar", "metal"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["coral", "sky", "mint"] as const;
    const metal = g.color("pebble", 4);
    const pad = g.paint(g.cylinder(0.16, 0.16, 0.08, g.P1), g.color(tones[p.tone] ?? "coral", 2));
    const post = g.stand(g.paint(g.cylinder(0.03, 0.03, 0.52, g.P1), metal), [0, 0.04, 0]);
    const foot = g.stand(g.paint(g.cylinder(0.17, 0.2, 0.04, g.P1), metal), [0, 0, 0]);
    const ring = g.lod(1) && g.at(g.paint(g.torus(0.13, 0.014, 360), metal), [0, 0.22, 0]);
    const m = g.merge(foot, post, g.stand(pad, [0, 0.56, 0]), ring);
    return g.markInteraction(m, "seat", "sit", [0, 0.64, 0], 0);
  },
});
