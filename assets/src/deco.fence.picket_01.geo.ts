import { defineRecipe, type Mesh } from "../../packages/geo/src/index";

// Fence section (1 cell): chubby pickets with a single rail behind them; rail sockets at the ends.
// `join` is the automatic corner-joining shape (docs/16 §3.6; the renderer derives it from the
// neighbors, it is not written to the save): 0 single, 1 end (+x neighbor), 2 straight, 3 corner (+x
// and +z), 4 T (+x, -x, +z), 5 cross.
export default defineRecipe({
  id: "deco.fence.picket_01",
  kitVer: 1,
  sizeClass: "small",
  proportions: ["fence"],
  tags: ["fence", "picket", "wood"],
  params: {
    pickets: { min: 2, max: 3, step: 1, default: 3 },
    heightU: { min: 8, max: 10, step: 1, default: 9 },
    join: { min: 0, max: 5, step: 1, default: 0 },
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
    // Rail: full (1 m along x) or half arm (0.5 m from the center toward +x); meets the neighbor's rail at the cell edge.
    const bar = (len: number, x: number) => g.at(g.paint(g.roundedBox([len, 0.1, 0.06], g.P1), rail), [x, H * 0.52, -0.03]);
    const panel = (k: number): Mesh => {
      const span = 1 - 0.18;
      const pickets = g.merge(...Array.from({ length: k }, (_, i) => g.stand(picket, [-span / 2 + (span * i) / (k - 1), 0, 0.025])));
      return g.merge(pickets, bar(1, 0));
    };
    // Post: joins the pieces at corner, T, cross and end. No pickets in a junction cell (triangle budget small: 300).
    const post = (x: number) => g.stand(g.paint(g.roundedBox([0.14, H, 0.14], g.P1), rail), [x, 0, 0]);
    const toZ = (m: Mesh) => g.rotate(m, [0, -90, 0]);
    switch (p.join) {
      case 1:
        return g.merge(panel(2), post(-0.43));
      case 3:
        return g.merge(bar(0.5, 0.25), toZ(bar(0.5, 0.25)), post(0));
      case 4:
        return g.merge(bar(1, 0), toZ(bar(0.5, 0.25)), post(0));
      case 5:
        return g.merge(bar(1, 0), toZ(bar(1, 0)), post(0));
      default:
        return panel(n);
    }
  },
});
