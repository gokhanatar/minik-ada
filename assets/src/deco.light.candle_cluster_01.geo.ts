import { defineRecipe } from "../../packages/geo/src/index";

// Candle cluster: three chubby candles of different heights on a clay plate, small flames on their tips.
export default defineRecipe({
  id: "deco.light.candle_cluster_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["candle", "light", "small"],
  params: {
    candles: { min: 2, max: 3, step: 1, default: 3 },
  },
  build(g, p) {
    const wax = g.color("honey", 1);
    const dish = g.color("clay", 3);
    const glow = g.emit("warm");
    const plate = g.stand(g.paint(g.cylinder(0.15, 0.13, 0.08, g.P1), dish), [0, 0, 0]);
    const spots: [number, number, number][] = [
      [-0.05, 0.24, -0.03],
      [0.06, 0.16, -0.04],
      [0.0, 0.11, 0.07],
    ];
    const flame = g.lathe([{ p: [0, 0], c: glow }, { p: [0.025, 0.02] }, { p: [0.015, 0.05] }, [0, 0.07]]);
    const parts = [plate];
    const lights: [number, number, number][] = [];
    for (let i = 0; i < p.candles; i++) {
      const [x, h, z] = spots[i]!;
      parts.push(g.stand(g.paint(g.cylinder(0.045, 0.05, h, g.P1), wax), [x, 0.06, z]));
      parts.push(g.at(flame, [x, 0.06 + h, z]));
      lights.push([x, 0.06 + h + 0.03, z]);
    }
    let m = g.merge(...parts);
    lights.forEach((q, i) => (m = g.markLight(m, `flame_${i}`, q)));
    return m;
  },
});
