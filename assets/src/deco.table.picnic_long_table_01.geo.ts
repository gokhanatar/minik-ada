import { defineRecipe } from "../../packages/geo/src/index";

// Long picnic table: two wide plank tops, crossed A-legs at the ends, long stretcher in the middle.
export default defineRecipe({
  id: "deco.table.picnic_long_table_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["table"],
  tags: ["table", "picnic", "wood", "surface"],
  params: {
    lengthU: { min: 28, max: 36, step: 4, default: 32 },
  },
  build(g, p) {
    const L = p.lengthU / 16;
    const wood = g.color("honey", 3);
    const dark = g.color("honey", 4);
    const H = 0.55;
    const plank = g.paint(g.roundedBox([L, 0.08, 0.36], g.P1), wood);
    const top = g.merge(g.stand(plank, [0, H - 0.08, 0.19]), g.stand(plank, [0, H - 0.08, -0.19]));
    const leg = g.paint(g.roundedBox([0.09, 0.5, 0.09], g.P1), dark);
    const lx = L / 2 - 0.25;
    const legs = g.merge(
      g.stand(leg, [-lx, 0, 0.12], [-18, 0, 0]),
      g.stand(leg, [-lx, 0, -0.12], [18, 0, 0]),
      g.stand(leg, [lx, 0, 0.12], [-18, 0, 0]),
      g.stand(leg, [lx, 0, -0.12], [18, 0, 0]),
    );
    const cross = g.paint(g.roundedBox([0.09, 0.08, 0.66], g.P1), dark);
    const rails = g.merge(
      g.at(cross, [-lx, H - 0.12, 0]),
      g.at(cross, [lx, H - 0.12, 0]),
      g.lod(1) && g.at(g.paint(g.roundedBox([2 * lx, 0.08, 0.08], g.P1), dark), [0, 0.2, 0]),
    );
    const m = g.merge(top, legs, rails);
    return g.markSurface(m, "top", [0, H, 0], [L - 0.1, 0.7]);
  },
});
