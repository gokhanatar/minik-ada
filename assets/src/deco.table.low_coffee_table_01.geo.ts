import { defineRecipe } from "../../packages/geo/src/index";

// Low coffee table: thick rounded top, four short tapered legs, thin shelf below.
export default defineRecipe({
  id: "deco.table.low_coffee_table_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["table", "low", "wood", "surface"],
  params: {
    widthU: { min: 12, max: 16, step: 2, default: 14 },
    shelf: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const D = 0.5;
    const top = g.color("honey", 2);
    const leg = g.color("clay", 3);
    const H = 0.38;
    const slab = g.stand(g.paint(g.roundedBox([W, 0.1, D], g.P2), top), [0, H - 0.1, 0]);
    const legM = g.paint(g.cylinder(0.035, 0.045, H - 0.08, g.P1), leg);
    const lx = W / 2 - 0.1, lz = D / 2 - 0.09;
    const legs = g.merge(g.stand(legM, [-lx, 0, -lz]), g.stand(legM, [lx, 0, -lz]), g.stand(legM, [-lx, 0, lz]), g.stand(legM, [lx, 0, lz]));
    const shelf = !!p.shelf && g.lod(1) && g.stand(g.paint(g.roundedBox([2 * lx, 0.08, 2 * lz], g.P1), leg), [0, 0.1, 0]);
    const m = g.merge(slab, legs, shelf);
    return g.markSurface(m, "top", [0, H, 0], [W - 0.1, D - 0.1]);
  },
});
