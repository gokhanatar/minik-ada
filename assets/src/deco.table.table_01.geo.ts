import { defineRecipe } from "../../packages/geo/src/index";

// Masa: tombul tabla, dört yuvarlak bacak, tabla altında kuşak.
export default defineRecipe({
  id: "deco.table.table_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["table"],
  tags: ["table", "wood", "surface"],
  params: {
    widthU: { min: 12, max: 20, step: 2, default: 16 },
    depthU: { min: 10, max: 14, step: 2, default: 12 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const D = p.depthU / 16;
    const top = g.color("clay", 2);
    const leg = g.color("clay", 3);
    const H = 0.55;
    const slab = g.stand(g.paint(g.roundedBox([W, 0.08, D], g.P1), top), [0, H - 0.08, 0]);
    const lx = W / 2 - 0.1, lz = D / 2 - 0.1;
    const legM = g.paint(g.roundedBox([0.08, H - 0.08, 0.08], g.P1), leg);
    const legs = g.merge(
      g.stand(legM, [-lx, 0, -lz]),
      g.stand(legM, [lx, 0, -lz]),
      g.stand(legM, [-lx, 0, lz]),
      g.stand(legM, [lx, 0, lz]),
    );
    let apron = null;
    if (g.lod(1)) {
      const long = g.paint(g.roundedBox([2 * lx, 0.08, 0.06], g.P1), leg);
      const short = g.paint(g.roundedBox([0.06, 0.08, 2 * lz], g.P1), leg);
      apron = g.merge(g.at(long, [0, H - 0.13, lz]), g.at(long, [0, H - 0.13, -lz]), g.at(short, [lx, H - 0.13, 0]), g.at(short, [-lx, H - 0.13, 0]));
    }
    const m = g.merge(slab, legs, apron);
    return g.markSurface(m, "top", [0, H, 0], [W - 0.08, D - 0.08]);
  },
});
