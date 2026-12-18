import { defineRecipe } from "../../packages/geo/src/index";

// Crystal rock: lumpy stone base with hexagonal, round-tipped crystals bursting out of it.
export default defineRecipe({
  id: "deco.nature.crystal_rock_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["rock", "stone", "crystal", "nature"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
    crystals: { min: 2, max: 4, step: 1, default: 3 },
  },
  build(g, p) {
    const stone = g.color("pebble", 3);
    const tones = ["lavender", "lagoon", "coral"] as const;
    const t = tones[p.tone] ?? "lavender";
    const gem = g.color(t, 2);
    const gemLight = g.color(t, 1);
    const base = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.2), [1.5, 0.9, 1.3]), 0.02, 4)), -0.08), stone);
    const shard = (h: number, c: typeof gem) =>
      g.paint(
        g.lathe([
          [0, 0],
          { p: [0.06, 0], r: g.P1 },
          { p: [0.06, h * 0.7], r: g.P1 },
          { p: [0.015, h], r: g.P1 },
          [0, h],
        ]),
        c,
      );
    const defs: [number, number, number, number, number][] = [
      [0, 0, 0.5, 0, 0],
      [0.1, 0.05, 0.34, -25, 10],
      [-0.1, -0.04, 0.3, 22, -8],
      [0.02, -0.12, 0.24, 6, -28],
    ];
    const parts = [base];
    defs.slice(0, p.crystals).forEach(([x, z, h, rz, rx], i) => {
      if (i >= 2 && !g.lod(0)) return;
      parts.push(g.at(shard(h, i % 2 ? gemLight : gem), [x, 0.08, z], [rx, i * 30, rz]));
    });
    return g.merge(...parts);
  },
});
