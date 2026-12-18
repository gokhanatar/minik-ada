import { defineRecipe } from "../../packages/geo/src/index";

// Festival stall: wooden counter, two posts, striped awning; pumpkin on the counter (Harvest Festival entrance).
export default defineRecipe({
  id: "deco.event.stall_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["stall", "harvest", "autumn"],
  params: {
    widthU: { min: 20, max: 24, step: 2, default: 22 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const wood = g.color("clay", 2);
    const post = g.color("clay", 3);
    const awning = g.color("coral", 2);
    const counter = g.stand(g.paint(g.roundedBox([W, 0.6, 0.5], g.P1), wood), [0, 0, 0.2]);
    const pm = g.paint(g.roundedBox([0.08, 1.3, 0.08], g.P1), post);
    const posts = g.merge(g.stand(pm, [-W / 2 + 0.06, 0, -0.2]), g.stand(pm, [W / 2 - 0.06, 0, -0.2]));
    const roof = g.at(g.paint(g.roundedBox([W + 0.1, 0.06, 0.9], g.P1), awning), [0, 1.33, 0.05], [12, 0, 0]);
    const pumpkin = g.lod(1) ? g.at(g.paint(g.scale(g.sphere(0.12), [1, 0.75, 1]), g.color("apricot", 3)), [W / 4, 0.68, 0.2]) : null;
    return g.merge(counter, posts, roof, pumpkin);
  },
});
