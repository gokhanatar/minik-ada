import { defineRecipe } from "../../packages/geo/src/index";

// River-stone wall section (1 edge): low stone footing with two large round river stones side by side on top.
export default defineRecipe({
  id: "deco.fence.riverstone_wall_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  proportions: ["fence"],
  tags: ["wall", "stone", "river", "forest", "line", "edge", "wall_riverstone"],
  params: {
    stoneU: { min: 4, max: 5, step: 1, default: 4 },
  },
  sockets: (p) => [
    { id: "end_l", type: "rail", pos: [-0.5, 0.3 + p.stoneU / 32, 0], normal: "-x" },
    { id: "end_r", type: "rail", pos: [0.5, 0.3 + p.stoneU / 32, 0], normal: "+x" },
  ],
  build(g, p) {
    const sh = p.stoneU / 16;
    const base = g.stand(g.paint(g.roundedBox([1, 0.3, 0.3], g.P1), g.color("pebble", 3)), [0, 0, 0]);
    const stone = (x: number, c: ReturnType<typeof g.color>, sx: number) =>
      g.stand(g.paint(g.scale(g.sphere(0.12), [sx, sh / 0.24, 1.15]), c), [x, 0.26, 0]);
    return g.merge(base, stone(-0.25, g.color("pebble", 2), 2), stone(0.25, g.color("clay", 2), 1.9));
  },
});
