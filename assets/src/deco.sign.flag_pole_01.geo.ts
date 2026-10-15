import { defineRecipe } from "../../packages/geo/src/index";

// Bayrak direği: taş kaide, ince direk, tepede top, renkli düz bayrak.
export default defineRecipe({
  id: "deco.sign.flag_pole_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["sign", "flag", "pole"],
  params: {
    tone: { min: 0, max: 3, step: 1, default: 0 },
    heightU: { min: 30, max: 36, step: 2, default: 32 },
  },
  build(g, p) {
    const H = p.heightU / 16;
    const stone = g.color("pebble", 3);
    const pole = g.color("pebble", 1);
    const flagTones = ["coral", "sky", "honey", "mint"] as const;
    const flag = g.color(flagTones[p.tone] ?? "coral", 2);
    const base = g.stand(g.paint(g.cylinder(0.14, 0.17, 0.12, g.P1), stone), [0, 0, 0]);
    const mast = g.stand(g.paint(g.cylinder(0.03, 0.035, H, g.P1), pole), [0, 0.1, 0]);
    const ball = g.stand(g.paint(g.sphere(0.05), flag), [0, H + 0.08, 0]);
    const cloth = g.plate(g.rect(0.56, 0.34), 0.04);
    const flagM = g.at(g.paint(cloth, flag), [0.31, H - 0.16, 0], [0, 0, g.rand(-2, 2)]);
    return g.merge(base, mast, ball, flagM);
  },
});
