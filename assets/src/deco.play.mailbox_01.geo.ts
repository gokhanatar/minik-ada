import { defineRecipe } from "../../packages/geo/src/index";

// Posta kutusu: direk üstünde kemer tavanlı kutu, yanında kalkık bayrak.
export default defineRecipe({
  id: "deco.play.mailbox_01",
  kitVer: 1,
  sizeClass: "small",
  interactive: true,
  tags: ["mailbox", "post", "play"],
  params: {
    flagUp: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const post = g.color("clay", 3);
    const box = g.color("sky", 2);
    const flag = g.color("coral", 2);
    const postH = 0.75;
    const pole = g.stand(g.paint(g.roundedBox([0.08, postH, 0.08], g.P1), post), [0, 0, 0]);
    const outline = [{ p: [-0.13, 0] as const, r: 0.06 }, { p: [0.13, 0] as const, r: 0.06 }, ...g.arc([0, 0.12], 0.13, 0, 180)];
    const body = g.at(g.paint(g.extrude(outline, 0.42, { bevel: g.P1 }), box), [0, postH - 0.02, 0.04]);
    const flagM = g.paint(g.roundedBox([0.06, 0.1, 0.16], g.P1), flag);
    const flagPart = g.at(flagM, [0.16, postH + 0.17, -0.02], [p.flagUp ? 0 : 90, 0, 0]);
    const m = g.merge(pole, body, flagPart);
    return g.markInteraction(m, "open", "use", [0, postH, 0.4], 0);
  },
});
