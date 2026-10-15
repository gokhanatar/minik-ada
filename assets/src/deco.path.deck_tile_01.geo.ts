import { defineRecipe } from "../../packages/geo/src/index";

// Ahşap güverte karesi: koyu çerçeve tabanı, içinde üç açık tonlu güverte tahtası.
export default defineRecipe({
  id: "deco.path.deck_tile_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["tile", "floor", "deck", "wood"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const frame = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), g.color("clay", 3)), [0, 0, 0]);
    const board = g.paint(g.roundedBox([0.88, 0.03, 0.27], g.P1), g.color(p.tone ? "apricot" : "clay", p.tone ? 1 : 2));
    return g.merge(frame, g.stand(board, [0, 0.04, -0.29]), g.stand(board, [0, 0.04, 0]), g.lod(1) && g.stand(board, [0, 0.04, 0.29]));
  },
});
