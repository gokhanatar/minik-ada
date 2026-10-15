import { defineRecipe } from "../../packages/geo/src/index";

// Kuş yemliği: direk üstünde tepsi, ortada küçük kulübe, iki eğik çatı levhası, tepside tohum taneleri.
export default defineRecipe({
  id: "deco.play.bird_feeder_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["birdfeeder", "bird", "garden", "forest"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const wood = g.color("clay", 3);
    const house = g.color("clay", 1);
    const roofC = g.color(p.tone ? "sky" : "coral", 3);
    const seed = g.color("honey", 2);
    const H = 1.15;
    const post = g.stand(g.paint(g.roundedBox([0.08, H, 0.08], g.P1), wood), [0, 0, 0]);
    const tray = g.stand(g.paint(g.roundedBox([0.4, 0.05, 0.4], g.P1), wood), [0, H, 0]);
    const box = g.stand(g.paint(g.roundedBox([0.2, 0.2, 0.2], g.P1), house), [0, H + 0.05, 0]);
    const slab = g.paint(g.roundedBox([0.2, 0.04, 0.3], g.P1), roofC);
    const roof = g.merge(g.at(slab, [-0.075, H + 0.31, 0], [0, 0, 35]), g.at(slab, [0.075, H + 0.31, 0], [0, 0, -35]));
    const grain = g.paint(g.sphere(0.03), seed);
    const seeds = g.lod(0) && g.merge(g.at(grain, [0.14, H + 0.06, 0.12]), g.at(grain, [-0.13, H + 0.06, 0.14]));
    const m = g.merge(post, tray, box, roof, seeds);
    return g.markInteraction(m, "watch", "look", [0, 0, 0.6], 180);
  },
});
