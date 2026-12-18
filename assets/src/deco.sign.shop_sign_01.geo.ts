import { defineRecipe } from "../../packages/geo/src/index";

// Hanging shop sign: post on a foot, side arm, blank board with rounded corners swinging from two hangers.
export default defineRecipe({
  id: "deco.sign.shop_sign_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["sign", "shop", "hanging", "wood"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const wood = g.color("clay", 3);
    const boardTones = ["honey", "mint", "coral"] as const;
    const board = g.color(boardTones[p.tone] ?? "honey", 2);
    const H = 1.6;
    const foot = g.stand(g.paint(g.roundedBox([0.32, 0.08, 0.32], g.P1), wood), [0, 0, 0]);
    const post = g.stand(g.paint(g.roundedBox([0.1, H, 0.1], g.P1), wood), [0, 0.04, 0]);
    const arm = g.at(g.paint(g.roundedBox([0.66, 0.08, 0.08], g.P1), wood), [0.3, H - 0.08, 0]);
    const brace = g.lod(0) && g.at(g.paint(g.roundedBox([0.3, 0.06, 0.06], g.P1), wood), [0.12, H - 0.22, 0], [0, 0, 40]);
    const chain = g.paint(g.cylinder(0.012, 0.012, 0.16, g.P1), wood);
    const chains = g.lod(1) && g.merge(g.at(chain, [0.2, H - 0.2, 0]), g.at(chain, [0.5, H - 0.2, 0]));
    const plaque = g.extrude(g.rect(0.46, 0.3), 0.05, { bevel: g.P1, round: 0.08 });
    const sign = g.at(g.paint(plaque, board), [0.35, H - 0.43, 0]);
    const knob = g.lod(1) && g.stand(g.paint(g.sphere(0.06), wood), [0, H + 0.02, 0]);
    return g.merge(foot, post, arm, brace, chains, sign, knob);
  },
});
