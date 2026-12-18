import { defineRecipe } from "../../packages/geo/src/index";

// Bucket and spade: plastic bucket with its handle raised and a small spade leaning against it.
export default defineRecipe({
  id: "deco.prop.sand_bucket_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["bucket", "shovel", "beach", "tropical", "prop"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["coral", "sky", "honey"] as const;
    const main = g.color(tones[p.tone] ?? "coral", 2);
    const inside = g.color(tones[p.tone] ?? "coral", 3);
    const tool = g.color("mint", 2);
    const bucket = g.lathe([
      { p: [0, 0], c: main },
      { p: [0.1, 0], r: g.P1 },
      { p: [0.13, 0.2], r: g.P1 },
      { p: [0.11, 0.2], r: g.P1, c: inside },
      [0, 0.17],
    ]);
    const handle = g.lod(1) && g.at(g.paint(g.torus(0.12, 0.012, 180), inside), [0, 0.19, 0], [80, 0, 0]);
    const stick = g.at(g.paint(g.cylinder(0.015, 0.015, 0.22, g.P1), tool), [0.2, 0.15, 0.05], [0, 0, 18]);
    const blade = g.at(g.paint(g.plate([[-0.05, 0], [0.05, 0], [0.04, 0.09], [0, 0.11], [-0.04, 0.09]], 0.04), tool), [0.23, 0.0, 0.05], [0, 0, 18]);
    const shovel = g.merge(stick, g.at(blade, [0, 0, 0]));
    return g.merge(bucket, handle, shovel);
  },
});
