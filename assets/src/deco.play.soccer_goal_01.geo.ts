import { defineRecipe } from "../../packages/geo/src/index";

// Küçük futbol kalesi: beyaz direkler ve üst direk, arkaya eğik dikmeler, açık renk file panosu.
export default defineRecipe({
  id: "deco.play.soccer_goal_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["soccer", "goal", "play", "sport"],
  params: {
    widthU: { min: 20, max: 24, step: 2, default: 22 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const bar = g.color("pebble", 1);
    const netC = g.color("mint", 1);
    const H = 0.9;
    const D = 0.5;
    const post = g.paint(g.cylinder(0.04, 0.04, H, g.P1), bar);
    const posts = g.merge(g.stand(post, [-W / 2, 0, 0]), g.stand(post, [W / 2, 0, 0]));
    const cross = g.at(g.paint(g.cylinder(0.04, 0.04, W + 0.08, g.P1), bar), [0, H, 0], [0, 0, 90]);
    const back = g.at(g.paint(g.cylinder(0.03, 0.03, W, g.P1), bar), [0, 0.03, -D], [0, 0, 90]);
    const slantL = Math.hypot(D, H);
    const slantA = (Math.atan2(D, H) * 180) / Math.PI;
    const slant = g.paint(g.cylinder(0.03, 0.03, slantL, g.P1), bar);
    const slants = g.lod(1) && g.merge(g.at(slant, [-W / 2, H / 2, -D / 2], [-slantA, 0, 0]), g.at(slant, [W / 2, H / 2, -D / 2], [-slantA, 0, 0]));
    const net = g.at(g.paint(g.plate(g.rect(W - 0.06, slantL - 0.06), 0.04), netC), [0, H / 2, -D / 2 - 0.02], [-slantA, 0, 0]);
    const m = g.merge(posts, cross, back, slants, net);
    return g.markInteraction(m, "kick", "play", [0, 0, 0.9], 180);
  },
});
