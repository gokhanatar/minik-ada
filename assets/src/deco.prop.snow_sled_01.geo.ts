import { defineRecipe } from "../../packages/geo/src/index";

// Sled: two runners curled up at the front, wooden seat on short uprights.
export default defineRecipe({
  id: "deco.prop.snow_sled_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["sled", "winter", "snow", "prop"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const runnerC = g.color("coral", 3);
    const seatC = g.color(p.tone ? "sky" : "clay", 2);
    const runner = g.extrude(
      [
        [-0.4, 0],
        [0.3, 0],
        [0.42, 0.1],
        [0.38, 0.17],
        [0.3, 0.07],
        [-0.4, 0.06],
      ],
      0.05,
      { bevel: g.P1 },
    );
    const r = g.paint(runner, runnerC);
    const runners = g.merge(g.at(r, [0, 0, 0.17]), g.at(r, [0, 0, -0.17]));
    const strut = g.paint(g.roundedBox([0.05, 0.1, 0.05], g.P1), runnerC);
    const struts = g.lod(1) && g.merge(
      g.stand(strut, [-0.25, 0.05, 0.17]),
      g.stand(strut, [0.15, 0.05, 0.17]),
      g.stand(strut, [-0.25, 0.05, -0.17]),
      g.stand(strut, [0.15, 0.05, -0.17]),
    );
    const seat = g.stand(g.paint(g.roundedBox([0.66, 0.06, 0.44], g.P1), seatC), [-0.04, 0.14, 0]);
    return g.merge(runners, struts, seat);
  },
});
