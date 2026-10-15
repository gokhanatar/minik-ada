import { defineRecipe } from "../../packages/geo/src/index";

// Geometrik desenli kilim: mercan zemin, iki uç şeridi, ortada iç içe iki baklava plakası.
export default defineRecipe({
  id: "deco.rug.geo_kilim_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "kilim", "pattern", "geometric"],
  params: {
    lengthU: { min: 20, max: 22, step: 2, default: 20 },
  },
  build(g, p) {
    const L = p.lengthU / 16, W = 0.8;
    const ground = g.color("coral", 2);
    const pat = g.color("honey", 2);
    const core = g.color("lagoon", 3);
    const lay = (outline: readonly (readonly [number, number])[], t: number, y: number, x: number, c: ReturnType<typeof g.color>) =>
      g.at(g.paint(g.plate(outline, t), c), [x, y, 0], [90, 0, 0]);
    const diamond = (w: number, d: number) =>
      [
        [0, -d / 2],
        [w / 2, 0],
        [0, d / 2],
        [-w / 2, 0],
      ] as const;
    return g.merge(
      lay(g.rect(L, W), 0.024, 0.012, 0, ground),
      lay(g.rect(0.1, W - 0.1), 0.03, 0.022, -L / 2 + 0.14, pat),
      lay(g.rect(0.1, W - 0.1), 0.03, 0.022, L / 2 - 0.14, pat),
      lay(diamond(0.62, 0.5), 0.03, 0.022, 0, pat),
      lay(diamond(0.28, 0.22), 0.03, 0.025, 0, core),
    );
  },
});
