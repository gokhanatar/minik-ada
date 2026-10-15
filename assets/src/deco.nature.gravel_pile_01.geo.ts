import { defineRecipe } from "../../packages/geo/src/index";

// Çakıl öbeği: alçak taş tümseği ve çevresine dağılmış yuvarlak çakıllar.
export default defineRecipe({
  id: "deco.nature.gravel_pile_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  tags: ["rock", "stone", "gravel", "nature"],
  params: {
    pebbles: { min: 2, max: 4, step: 1, default: 4 },
  },
  build(g, p) {
    const stone = g.color("pebble", 2);
    const light = g.color("pebble", 1);
    const dark = g.color("pebble", 3);
    const mound = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.32, 0], r: g.P1 },
        { p: [0.2, 0.08], smooth: true },
        [0, 0.12],
      ]),
      stone,
    );
    const pb = g.flattenBase(g.superellipsoid([0.06, 0.04, 0.05], 0.6, 0.8), -0.02);
    const spots: [number, number, number][] = [
      [0.3, 0.02, 0.12],
      [-0.28, 0.02, -0.08],
      [0.08, 0.1, -0.06],
      [-0.1, 0.06, 0.22],
      [0.2, 0.02, -0.26],
    ];
    const parts = [mound];
    spots.slice(0, p.pebbles).forEach((s, i) => {
      if (i >= 1 && !g.lod(0)) return;
      parts.push(g.at(g.paint(g.scale(pb, 1 - i * 0.08), i % 2 ? dark : light), [s[0], s[1] + 0.02, s[2]], [0, i * 50, 0]));
    });
    return g.merge(...parts);
  },
});
