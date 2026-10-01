import { defineRecipe } from "../../packages/geo/src/index";

// Bahçe bankı: tombul ahşap oturak, sırtlık ve kolçaklar isteğe bağlı.
export default defineRecipe({
  id: "deco.seat.bench_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["bench", "seat", "wood"],
  params: {
    lengthU: { min: 20, max: 32, step: 2, default: 24 },
    backrest: { min: 0, max: 1, step: 1, default: 1 },
    arms: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const L = p.lengthU / 16;
    const wood = g.color("clay", 2);
    const dark = g.color("clay", 3);
    const legX = L / 2 - 0.14;
    const seat = g.stand(g.paint(g.roundedBox([L, 0.08, 0.44], g.P1), wood), [0, 0.29, 0.02]);
    const leg = g.paint(g.roundedBox([0.08, 0.29, 0.08], g.P1), dark);
    const legs = g.merge(
      g.stand(leg, [-legX, 0, 0.16]),
      g.stand(leg, [legX, 0, 0.16]),
      g.stand(leg, [-legX, 0, -0.14]),
      g.stand(leg, [legX, 0, -0.14]),
    );
    let back = null;
    if (p.backrest) {
      const post = g.paint(g.roundedBox([0.08, 0.42, 0.08], g.P1), dark);
      back = g.merge(
        g.stand(post, [-legX, 0.33, -0.17], [-8, 0, 0]),
        g.stand(post, [legX, 0.33, -0.17], [-8, 0, 0]),
        g.at(g.paint(g.roundedBox([L - 0.06, 0.2, 0.07], g.P1), wood), [0, 0.62, -0.22], [-8, 0, 0]),
      );
    }
    let arms = null;
    if (p.arms) {
      const armX = L / 2 - 0.05;
      const rest = g.paint(g.roundedBox([0.08, 0.06, 0.42], g.P1), wood);
      const post = g.paint(g.roundedBox([0.07, 0.17, 0.07], g.P1), dark);
      arms = g.merge(
        g.stand(rest, [-armX, 0.53, 0.02]),
        g.stand(rest, [armX, 0.53, 0.02]),
        g.lod(1) && g.stand(post, [-armX, 0.37, 0.15]),
        g.lod(1) && g.stand(post, [armX, 0.37, 0.15]),
      );
    }
    let m = g.merge(seat, legs, back, arms);
    m = g.markInteraction(m, "seat_l", "sit", [-L / 4, 0.37, 0.04], 0);
    m = g.markInteraction(m, "seat_r", "sit", [L / 4, 0.37, 0.04], 0);
    return m;
  },
});
