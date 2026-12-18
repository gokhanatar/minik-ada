import { defineRecipe } from "../../packages/geo/src/index";

// Campfire: round stone ring, stacked logs, glowing flame in the middle.
export default defineRecipe({
  id: "deco.light.campfire_ring_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["campfire", "light", "fire", "stone"],
  params: {
    stones: { min: 6, max: 8, step: 1, default: 7 },
    logs: { min: 2, max: 3, step: 1, default: 3 },
  },
  build(g, p) {
    const stone = g.color("pebble", 2);
    const wood = g.color("clay", 3);
    const glow = g.emit("warm");
    const ring = [];
    for (let i = 0; i < p.stones; i++) {
      const a = (i / p.stones) * Math.PI * 2;
      const r = 0.34;
      const rock = g.scale(g.paint(g.sphere(0.07), stone), [1.45, 0.95, 1.15]);
      ring.push(g.stand(rock, [Math.cos(a) * r, 0, Math.sin(a) * r], [0, (-a * 180) / Math.PI, 0]));
    }
    const log = g.paint(g.cylinder(0.05, 0.05, 0.42, g.P1), wood);
    const logs = [];
    for (let i = 0; i < p.logs; i++) logs.push(g.stand(log, [0, 0, 0], [0, (i * 180) / p.logs, 62]));
    const flame = g.lathe([{ p: [0, 0], c: glow }, { p: [0.13, 0.06], r: g.P1 }, { p: [0.09, 0.2] }, { p: [0.03, 0.34] }, [0, 0.38]]);
    let m = g.merge(...ring, ...logs, g.at(flame, [0, 0.04, 0]));
    m = g.markLight(m, "fire", [0, 0.2, 0]);
    return m;
  },
});
