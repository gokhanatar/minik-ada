import { defineRecipe } from "../../packages/geo/src/index";

// Long picnic bench: wide backless plank seat, A-shaped legs at the ends, lower stretcher.
export default defineRecipe({
  id: "deco.seat.long_picnic_bench_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["bench", "seat", "picnic", "wood"],
  params: {
    lengthU: { min: 28, max: 36, step: 4, default: 32 },
  },
  build(g, p) {
    const L = p.lengthU / 16;
    const wood = g.color("honey", 3);
    const dark = g.color("honey", 4);
    const seat = g.stand(g.paint(g.roundedBox([L, 0.08, 0.34], g.P1), wood), [0, 0.3, 0]);
    const leg = g.paint(g.roundedBox([0.08, 0.34, 0.08], g.P1), dark);
    const lx = L / 2 - 0.2;
    const legs = g.merge(
      g.stand(leg, [-lx, 0, 0.08], [16, 0, 0]),
      g.stand(leg, [-lx, 0, -0.08], [-16, 0, 0]),
      g.stand(leg, [lx, 0, 0.08], [16, 0, 0]),
      g.stand(leg, [lx, 0, -0.08], [-16, 0, 0]),
    );
    const rail = g.lod(1) && g.at(g.paint(g.roundedBox([2 * lx, 0.08, 0.08], g.P1), dark), [0, 0.14, 0]);
    let m = g.merge(seat, legs, rail);
    m = g.markInteraction(m, "seat_l", "sit", [-L / 3, 0.38, 0], 0);
    m = g.markInteraction(m, "seat_c", "sit", [0, 0.38, 0], 0);
    m = g.markInteraction(m, "seat_r", "sit", [L / 3, 0.38, 0], 0);
    return m;
  },
});
