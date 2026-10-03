import { defineRecipe } from "../../packages/geo/src/index";

// İsim panosu: iki direk arasında çerçeveli boş pano, tepede küçük çatı kapağı (yazı yok).
export default defineRecipe({
  id: "deco.sign.name_board_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["sign", "board", "frame", "wood"],
  params: {
    widthU: { min: 12, max: 16, step: 2, default: 14 },
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const wood = g.color("clay", 3);
    const panelC = g.color(p.tone ? "sky" : "honey", 1);
    const roofC = g.color("coral", 3);
    const postH = 1.2;
    const post = g.paint(g.roundedBox([0.09, postH, 0.09], g.P1), wood);
    const posts = g.merge(g.stand(post, [-W / 2, 0, 0]), g.stand(post, [W / 2, 0, 0]));
    const ph = 0.46;
    const outer = g.rect(W - 0.02, ph + 0.1);
    const hole = g.rect(W - 0.18, ph - 0.06);
    const frame = g.at(g.paint(g.extrude(outer, 0.07, { bevel: g.P1, holes: [hole] }), wood), [0, 0.85, 0]);
    const panel = g.at(g.paint(g.roundedBox([W - 0.14, ph - 0.02, 0.05], g.P1), panelC), [0, 0.85, 0]);
    const roof = g.lod(1) && g.at(g.paint(g.roundedBox([W + 0.16, 0.06, 0.18], g.P1), roofC), [0, 1.16, 0]);
    return g.merge(posts, frame, panel, roof);
  },
});
