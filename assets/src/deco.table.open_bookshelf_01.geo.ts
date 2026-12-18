import { defineRecipe } from "../../packages/geo/src/index";

// Open bookshelf: side panels, top, middle shelf and base; colorful clusters of books on the shelf.
export default defineRecipe({
  id: "deco.table.open_bookshelf_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["shelf", "books", "wood"],
  params: {
    widthU: { min: 12, max: 16, step: 2, default: 14 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const wood = g.color("clay", 2);
    const bookA = g.color("lavender", 2);
    const bookB = g.color("coral", 2);
    const H = 1.1;
    const side = g.paint(g.roundedBox([0.08, H, 0.34], g.P1), wood);
    const sides = g.merge(g.stand(side, [-W / 2, 0, 0]), g.stand(side, [W / 2, 0, 0]));
    const board = g.paint(g.roundedBox([W, 0.08, 0.32], g.P1), wood);
    const boards = g.merge(g.stand(board, [0, 0.04, 0]), g.stand(board, [0, 0.54, 0]), g.stand(board, [0, H - 0.08, 0]));
    const books = g.merge(
      g.stand(g.paint(g.roundedBox([W * 0.45, 0.32, 0.24], g.P1), bookA), [-W * 0.2, 0.12, 0.01]),
      g.stand(g.paint(g.roundedBox([W * 0.35, 0.26, 0.24], g.P1), bookB), [W * 0.25, 0.12, 0.01]),
      g.stand(g.paint(g.roundedBox([W * 0.5, 0.3, 0.24], g.P1), bookB), [-W * 0.12, 0.62, 0.01]),
    );
    const m = g.merge(sides, boards, books);
    return g.markSurface(m, "top", [0, H, 0], [W, 0.3]);
  },
});
