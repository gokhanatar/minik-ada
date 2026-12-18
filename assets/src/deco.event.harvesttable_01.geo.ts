import { defineRecipe } from "../../packages/geo/src/index";

// Harvest table: long chubby top, four legs, orange runner across the middle of the top (Harvest Festival).
export default defineRecipe({
  id: "deco.event.harvesttable_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["table"],
  tags: ["table", "surface", "harvest", "autumn"],
  params: {
    widthU: { min: 18, max: 24, step: 2, default: 20 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const D = 0.75;
    const top = g.color("clay", 2);
    const leg = g.color("clay", 3);
    const cloth = g.color("apricot", 2);
    const H = 0.55;
    const slab = g.stand(g.paint(g.roundedBox([W, 0.08, D], g.P1), top), [0, H - 0.08, 0]);
    const lx = W / 2 - 0.1;
    const lz = D / 2 - 0.1;
    const legM = g.paint(g.roundedBox([0.08, H - 0.08, 0.08], g.P1), leg);
    const legs = g.merge(g.stand(legM, [-lx, 0, -lz]), g.stand(legM, [lx, 0, -lz]), g.stand(legM, [-lx, 0, lz]), g.stand(legM, [lx, 0, lz]));
    const runner = g.lod(1) ? g.stand(g.paint(g.roundedBox([0.3, 0.09, D + 0.04], g.P1), cloth), [0, H - 0.08, 0]) : null;
    const m = g.merge(slab, legs, runner);
    return g.markSurface(m, "top", [0, H, 0], [W - 0.08, D - 0.08]);
  },
});
