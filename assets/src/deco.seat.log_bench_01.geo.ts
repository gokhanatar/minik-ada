import { defineRecipe } from "../../packages/geo/src/index";

// Kütük bank: iki kısa kütük ayak üstünde yassı yatay kütük, üstünde yosun tutamları.
export default defineRecipe({
  id: "deco.seat.log_bench_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["bench", "seat", "log", "forest"],
  params: {
    lengthU: { min: 20, max: 28, step: 2, default: 24 },
    moss: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const L = p.lengthU / 16;
    const bark = g.color("clay", 3);
    const cut = g.color("clay", 2);
    const mossC = g.color("grass", 3);
    const stump = g.paint(g.cylinder(0.12, 0.14, 0.22, g.P1), bark);
    const sx = L / 2 - 0.22;
    const stumps = g.merge(g.stand(stump, [-sx, 0, 0]), g.stand(stump, [sx, 0, 0]));
    const log = g.scale(
      g.lathe([
        { p: [0, 0], c: cut },
        { p: [0.15, 0], r: g.P1, c: bark },
        { p: [0.15, L], r: g.P1, c: cut },
        [0, L],
      ]),
      [0.6, 1, 1],
    );
    const seat = g.stand(g.rotate(log, [0, 0, 90]), [L / 2, 0.2, 0]);
    const tufts =
      !!p.moss &&
      g.lod(0) &&
      g.merge(
        g.at(g.paint(g.scale(g.sphere(0.06), [1.4, 0.6, 1]), mossC), [-L / 3, 0.38, -0.06]),
        g.at(g.paint(g.scale(g.sphere(0.05), [1.3, 0.6, 1]), mossC), [L / 2.6, 0.38, 0.05]),
      );
    let m = g.merge(stumps, seat, tufts);
    m = g.markInteraction(m, "seat_l", "sit", [-L / 4, 0.38, 0], 0);
    m = g.markInteraction(m, "seat_r", "sit", [L / 4, 0.38, 0], 0);
    return m;
  },
});
