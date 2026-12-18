import { defineRecipe } from "../../packages/geo/src/index";

// Lemonade stand: wooden counter, striped awning on two uprights, pitcher on the counter.
export default defineRecipe({
  id: "deco.table.lemonade_stand_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["counter"],
  tags: ["counter", "stand", "market", "surface"],
  params: {
    widthU: { min: 16, max: 22, step: 2, default: 18 },
    pitcher: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const wood = g.color("clay", 2);
    const post = g.color("clay", 3);
    const a = g.color("honey", 2);
    const b = g.color("coral", 2);
    const H = 0.64;
    const body = g.stand(g.paint(g.roundedBox([W, H - 0.08, 0.5], g.P1), wood), [0, 0, 0]);
    const top = g.stand(g.paint(g.roundedBox([W + 0.08, 0.08, 0.58], g.P1), post), [0, H - 0.08, 0]);
    const stripe = g.lod(1) && g.at(g.paint(g.roundedBox([W - 0.1, 0.12, 0.08], g.P1), a), [0, H * 0.6, 0.24]);
    const pole = g.paint(g.roundedBox([0.08, 0.92, 0.08], g.P1), post);
    const px = W / 2 - 0.04;
    const poles = g.merge(g.stand(pole, [-px, H, -0.22]), g.stand(pole, [px, H, -0.22]));
    const n = 3;
    const sw = (W + 0.16) / n;
    const strips = [];
    for (let i = 0; i < n; i++) {
      const s = g.paint(g.roundedBox([sw, 0.08, 0.7], g.P1), i % 2 ? b : a);
      strips.push(g.at(s, [-(W + 0.16) / 2 + sw * (i + 0.5), H + 0.92, 0.05], [-14, 0, 0]));
    }
    const jug =
      !!p.pitcher &&
      g.lod(1) &&
      g.at(
        g.lathe([{ p: [0, 0], c: a }, { p: [0.07, 0], r: g.P1 }, { p: [0.08, 0.12], r: g.P1 }, { p: [0.05, 0.2], r: g.P1 }, [0, 0.2]]),
        [W / 4, H, 0.05],
      );
    const m = g.merge(body, top, stripe, poles, ...strips, jug);
    return g.markSurface(m, "top", [0, H, 0], [W, 0.5]);
  },
});
