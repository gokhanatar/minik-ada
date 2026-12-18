import { defineRecipe } from "../../packages/geo/src/index";

// Workbench: thick wooden top, four legs, lower shelf and a vise on top.
export default defineRecipe({
  id: "deco.table.work_bench_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["table", "bench", "work", "surface"],
  params: {
    widthU: { min: 20, max: 26, step: 2, default: 22 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const D = 0.5;
    const H = 0.58;
    const top = g.color("apricot", 3);
    const wood = g.color("clay", 3);
    const metal = g.color("pebble", 4);
    const slab = g.stand(g.paint(g.roundedBox([W, 0.09, D], g.P1), top), [0, H - 0.09, 0]);
    const leg = g.paint(g.roundedBox([0.07, H - 0.09, 0.07], g.P1), wood);
    const lx = W / 2 - 0.08, lz = D / 2 - 0.07;
    const legs = g.merge(g.stand(leg, [-lx, 0, -lz]), g.stand(leg, [lx, 0, -lz]), g.stand(leg, [-lx, 0, lz]), g.stand(leg, [lx, 0, lz]));
    const shelf = g.lod(1) && g.stand(g.paint(g.roundedBox([2 * lx, 0.05, 2 * lz], g.P1), wood), [0, 0.14, 0]);
    const vise = g.stand(g.paint(g.roundedBox([0.14, 0.1, 0.12], g.P1), metal), [W / 2 - 0.2, H, 0]);
    const m = g.merge(slab, legs, shelf, vise);
    return g.markSurface(m, "top", [-0.1, H, 0], [W - 0.4, D - 0.1]);
  },
});
