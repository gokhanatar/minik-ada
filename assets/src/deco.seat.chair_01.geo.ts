import { defineRecipe } from "../../packages/geo/src/index";

// Sandalye: nane minderli oturak, yuvarlak bacaklar, hafif geriye yatık sırtlık.
export default defineRecipe({
  id: "deco.seat.chair_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["chair", "seat", "wood"],
  params: {
    backU: { min: 6, max: 9, step: 1, default: 7 },
  },
  build(g, p) {
    const wood = g.color("clay", 3);
    const cushion = g.color("mint", 2);
    const seatY = 0.3;
    const back = p.backU / 16;
    const seat = g.stand(g.paint(g.roundedBox([0.42, 0.07, 0.42], g.P1), cushion), [0, seatY, 0]);
    const legF = g.paint(g.roundedBox([0.07, seatY + 0.02, 0.07], g.P1), wood);
    const legB = g.paint(g.roundedBox([0.07, seatY + back, 0.07], g.P1), wood);
    const legs = g.merge(
      g.stand(legF, [-0.17, 0, 0.17]),
      g.stand(legF, [0.17, 0, 0.17]),
      g.stand(legB, [-0.17, 0, -0.17], [-4, 0, 0]),
      g.stand(legB, [0.17, 0, -0.17], [-4, 0, 0]),
    );
    const panel = g.at(g.paint(g.roundedBox([0.36, 0.2, 0.06], g.P1), cushion), [0, seatY + back - 0.12, -0.19], [-6, 0, 0]);
    const rail = g.lod(1) && g.at(g.paint(g.roundedBox([0.36, 0.06, 0.06], g.P1), wood), [0, seatY + 0.17, -0.18]);
    const m = g.merge(seat, legs, panel, rail);
    return g.markInteraction(m, "seat", "sit", [0, seatY + 0.07, 0.02], 0);
  },
});
