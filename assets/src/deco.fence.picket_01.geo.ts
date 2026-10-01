import { defineRecipe } from "../../packages/geo/src/index";

// Çit parçası (1 hücre): tombul kazıklar ve arkada tek kuşak; uçlarda ray soketleri.
export default defineRecipe({
  id: "deco.fence.picket_01",
  kitVer: 1,
  sizeClass: "small",
  proportions: ["fence"],
  tags: ["fence", "picket", "wood"],
  params: {
    pickets: { min: 2, max: 3, step: 1, default: 3 },
    heightU: { min: 8, max: 10, step: 1, default: 9 },
  },
  sockets: (p) => [
    { id: "end_l", type: "rail", pos: [-0.5, (p.heightU / 16) * 0.52, -0.03], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, (p.heightU / 16) * 0.52, -0.03], normal: "+x" },
  ],
  build(g, p) {
    const paintWhite = g.color("pebble", 1);
    const rail = g.color("clay", 3);
    const H = p.heightU / 16;
    const n = p.pickets;
    const picket = g.paint(g.roundedBox([0.12, H, 0.06], g.P1), paintWhite);
    const span = 1 - 0.18;
    const pickets = g.merge(...Array.from({ length: n }, (_, i) => g.stand(picket, [-span / 2 + (span * i) / (n - 1), 0, 0.025])));
    const bar = g.at(g.paint(g.roundedBox([1, 0.1, 0.06], g.P1), rail), [0, H * 0.52, -0.03]);
    return g.merge(pickets, bar);
  },
});
