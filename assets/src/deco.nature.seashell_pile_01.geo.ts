import { defineRecipe } from "../../packages/geo/src/index";

// Deniz kabuğu öbeği: alçak kum tümseği, dilimli tarak kabukları ve sivri burgulu kabuk.
export default defineRecipe({
  id: "deco.nature.seashell_pile_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["shell", "sand", "beach", "tropical", "nature"],
  params: {
    shells: { min: 2, max: 4, step: 1, default: 3 },
  },
  build(g, p) {
    const sand = g.color("honey", 1);
    const shellA = g.color("coral", 1);
    const shellB = g.color("coral", 2);
    const mound = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.36, 0], r: g.P1 },
        { p: [0.22, 0.07], smooth: true },
        [0, 0.1],
      ]),
      sand,
    );
    const scallop = g.scale(g.lathe(g.arc([0, 0], 0.09, 0, 90), { sectors: { count: 8, colors: [shellA, shellB] } }), [1, 0.4, 1]);
    const conch = g.lathe([
      { p: [0, 0], c: shellB },
      { p: [0.06, 0.02], smooth: true },
      { p: [0.05, 0.06], c: shellA },
      { p: [0.03, 0.1], smooth: true },
      { p: [0.012, 0.15], r: g.P1, c: shellB },
      [0, 0.15],
    ]);
    const parts = [mound, g.at(conch, [0.04, 0.06, 0.02], [0, 0, -70])];
    const spots: [number, number, number, number][] = [
      [-0.16, 0.05, 0.1, 15],
      [0.2, 0.03, -0.12, -10],
      [-0.06, 0.06, -0.18, 20],
    ];
    spots.slice(0, p.shells - 1).forEach(([x, y, z, rx], i) => {
      if (i >= 1 && !g.lod(0)) return;
      parts.push(g.at(scallop, [x, y, z], [rx, i * 70, 0]));
    });
    return g.merge(...parts);
  },
});
