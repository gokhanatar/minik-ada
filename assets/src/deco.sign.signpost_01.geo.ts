import { defineRecipe } from "../../packages/geo/src/index";

// Yön tabelası: pahlı direk, ok biçimli boş levha (yazı yok, K19), yuvarlak tepe.
export default defineRecipe({
  id: "deco.sign.signpost_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["sign", "arrow", "wood"],
  params: {
    flip: { min: 0, max: 1, step: 1, default: 0 },
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const post = g.color("clay", 3);
    const boardTones = ["honey", "mint", "sky"] as const;
    const board = g.color(boardTones[p.tone] ?? "honey", 2);
    const pole = g.stand(g.paint(g.roundedBox([0.1, 1.05, 0.1], g.P1), post), [0, 0, 0]);
    const arrow = g.extrude(
      [
        [-0.3, -0.12],
        [0.18, -0.12],
        [0.33, 0],
        [0.18, 0.12],
        [-0.3, 0.12],
      ],
      0.06,
      { bevel: g.P1 },
    );
    const sign = g.at(g.paint(arrow, board), [0.06, 0.8, 0.08], [0, p.flip ? 180 : 0, g.rand(-3, 3)]);
    const knob = g.lod(1) && g.stand(g.paint(g.sphere(0.065), post), [0, 1.0, 0]);
    return g.merge(pole, sign, knob);
  },
});
