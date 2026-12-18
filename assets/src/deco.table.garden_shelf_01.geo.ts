import { defineRecipe } from "../../packages/geo/src/index";

// Garden shelf: two side uprights, two wooden shelves, clay pots with greenery on the shelves.
export default defineRecipe({
  id: "deco.table.garden_shelf_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["shelf", "garden", "pot", "wood"],
  params: {
    pots: { min: 1, max: 3, step: 1, default: 2 },
  },
  build(g, p) {
    const wood = g.color("clay", 2);
    const pot = g.color("apricot", 3);
    const leaf = g.color("grass", 2);
    const W = 0.9;
    const side = g.paint(g.roundedBox([0.08, 1.0, 0.36], g.P1), wood);
    const sides = g.merge(g.stand(side, [-W / 2, 0, 0]), g.stand(side, [W / 2, 0, 0]));
    const board = g.paint(g.roundedBox([W, 0.08, 0.34], g.P1), wood);
    const shelves = g.merge(g.stand(board, [0, 0.2, 0]), g.stand(board, [0, 0.62, 0]));
    const potM = g.merge(
      g.stand(g.paint(g.cylinder(0.08, 0.06, 0.13, g.P1), pot), [0, 0, 0]),
      g.stand(g.paint(g.sphere(0.07), leaf), [0, 0.11, 0]),
    );
    const spots: [number, number, number][] = [
      [-0.22, 0.7, 0],
      [0.2, 0.28, 0.02],
      [0.18, 0.7, -0.02],
    ];
    const pots = [];
    for (let i = 0; i < p.pots; i++) pots.push(g.at(potM, spots[i]!));
    const m = g.merge(sides, shelves, ...pots);
    return g.markSurface(m, "shelf", [0, 0.28, 0], [W - 0.1, 0.3]);
  },
});
