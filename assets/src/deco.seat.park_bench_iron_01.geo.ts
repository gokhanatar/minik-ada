import { defineRecipe } from "../../packages/geo/src/index";

// Demir ayaklı park bankı: metal çubuk ayaklar, iki oturak çıtası, iki sırt çıtası, metal kolçaklar.
export default defineRecipe({
  id: "deco.seat.park_bench_iron_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["bench", "seat", "park", "metal"],
  params: {
    lengthU: { min: 22, max: 30, step: 2, default: 26 },
    arms: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const L = p.lengthU / 16;
    const wood = g.color("apricot", 3);
    const iron = g.color("pebble", 4);
    const lx = L / 2 - 0.12;
    const slat = g.paint(g.roundedBox([L, 0.08, 0.18], g.P1), wood);
    const seat = g.merge(g.stand(slat, [0, 0.3, 0.1]), g.stand(slat, [0, 0.3, -0.1]));
    const backSlat = g.paint(g.roundedBox([L, 0.15, 0.08], g.P1), wood);
    const back = g.merge(g.at(backSlat, [0, 0.52, -0.24], [-12, 0, 0]), g.at(backSlat, [0, 0.74, -0.29], [-12, 0, 0]));
    const legF = g.paint(g.cylinder(0.035, 0.04, 0.32, g.P1), iron);
    const legB = g.paint(g.cylinder(0.035, 0.04, 0.84, g.P1), iron);
    const legs = g.merge(
      g.stand(legF, [-lx, 0, 0.16]),
      g.stand(legF, [lx, 0, 0.16]),
      g.stand(legB, [-lx, 0, -0.2], [-10, 0, 0]),
      g.stand(legB, [lx, 0, -0.2], [-10, 0, 0]),
    );
    let arms = null;
    if (p.arms) {
      const rest = g.paint(g.cylinder(0.035, 0.035, 0.4, g.P1), iron);
      arms = g.merge(g.at(rest, [-L / 2 + 0.06, 0.56, -0.02], [90, 0, 0]), g.at(rest, [L / 2 - 0.06, 0.56, -0.02], [90, 0, 0]));
    }
    let m = g.merge(seat, back, legs, arms);
    m = g.markInteraction(m, "seat_l", "sit", [-L / 4, 0.38, 0.04], 0);
    m = g.markInteraction(m, "seat_r", "sit", [L / 4, 0.38, 0.04], 0);
    return m;
  },
});
