import { defineRecipe } from "../../packages/geo/src/index";

// Mushroom: chubby stem, round red cap with a cream underside, slightly tilted pose.
export default defineRecipe({
  id: "deco.nature.mushroom_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  tags: ["mushroom", "nature"],
  params: {
    capU: { min: 3, max: 5, step: 1, default: 4 },
  },
  build(g, p) {
    const stemC = g.color("honey", 1);
    const under = g.color("apricot", 1);
    const cap = g.color("coral", 2);
    const R = 0.12 + p.capU * 0.025;
    const stem = g.lathe([
      [0, 0],
      { p: [0.095, 0], r: g.P1 },
      { p: [0.072, 0.12], smooth: true },
      [0.066, 0.24],
      [0, 0.24],
    ]);
    const capH = R * 0.75;
    const steps = g.lod(0) ? 4 : 2;
    const dome = Array.from({ length: steps }, (_, i) => {
      const a = ((i + 1) / (steps + 1)) * (Math.PI / 2);
      return { p: [R * Math.cos(a), 0.19 + capH * Math.sin(a)] as const, smooth: true };
    });
    const capMesh = g.lathe([
      { p: [0, 0.21], c: under },
      { p: [R, 0.18], r: g.P2, c: cap },
      ...dome,
      [0, 0.19 + capH],
    ]);
    return g.asym(g.merge(g.paint(stem, stemC), capMesh), 0.04);
  },
});
