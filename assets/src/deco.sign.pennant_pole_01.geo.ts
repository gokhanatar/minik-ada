import { defineRecipe } from "../../packages/geo/src/index";

// Pennant pole: a line from a tall pole down to a ground stake with colored triangular pennants in sequence.
export default defineRecipe({
  id: "deco.sign.pennant_pole_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["sign", "pennant", "bunting", "pole"],
  params: {
    count: { min: 3, max: 5, step: 1, default: 4 },
  },
  build(g, p) {
    const wood = g.color("honey", 3);
    const a = g.color("coral", 2);
    const b = g.color("honey", 1);
    const c = g.color("sky", 2);
    const H = 1.85;
    const run = 0.8;
    const low = 0.55;
    const mast = g.stand(g.paint(g.cylinder(0.035, 0.04, H, g.P1), wood), [-run / 2, 0, 0]);
    const top = g.stand(g.paint(g.sphere(0.05), a), [-run / 2, H - 0.02, 0]);
    const stake = g.stand(g.paint(g.roundedBox([0.08, low + 0.04, 0.08], g.P1), wood), [run / 2, 0, 0]);
    const y0 = H - 0.12;
    const len = Math.hypot(run, y0 - low);
    const ang = (Math.atan2(y0 - low, run) * 180) / Math.PI;
    const rope = g.at(g.paint(g.cylinder(0.012, 0.012, len, g.P1), wood), [0, (y0 + low) / 2, 0], [0, 0, 90 + ang]);
    const tri = g.extrude(
      [
        [-0.08, 0],
        [0, -0.17],
        [0.08, 0],
      ],
      0.04,
      { bevel: g.P1 },
    );
    const cols = [a, b, c];
    const flags = [];
    for (let i = 0; i < p.count; i++) {
      const t = (i + 0.7) / (p.count + 0.4);
      const x = -run / 2 + run * t;
      const y = y0 - (y0 - low) * t;
      flags.push(g.at(g.paint(tri, cols[i % 3]!), [x, y - 0.01, 0], [0, 0, -ang * 0.4]));
    }
    return g.merge(mast, top, stake, rope, ...flags);
  },
});
