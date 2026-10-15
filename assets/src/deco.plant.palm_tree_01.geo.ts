import { defineRecipe } from "../../packages/geo/src/index";

// Palmiye: boğumlu, hafif eğik gövde, sarkan yassı yapraklar, tepede hindistan cevizleri.
export default defineRecipe({
  id: "deco.plant.palm_tree_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["treeSmall"],
  tags: ["tree", "plant", "palm", "tropical"],
  params: {
    heightU: { min: 28, max: 36, step: 2, default: 32 },
    nuts: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const trunkC = g.color("honey", 3);
    const ringC = g.color("honey", 2);
    const leaf = g.color("grass", 2);
    const nut = g.color("clay", 3);
    const H = p.heightU / 16;
    const segs = 3;
    const segH = (H - 0.35) / segs;
    const parts = [];
    let x = 0;
    for (let i = 0; i < segs; i++) {
      const r = 0.12 - i * 0.012;
      const seg = g.lathe([
        { p: [0, 0], c: trunkC },
        { p: [r, 0], r: g.P1, c: ringC },
        { p: [r * 0.82, segH], c: trunkC },
        [0, segH],
      ]);
      parts.push(g.at(seg, [x, i * segH, 0], [0, 0, -4]));
      x += segH * 0.08;
    }
    const topY = segs * segH;
    const frond = g.paint(g.scale(g.sphere(0.2), [3.2, 0.25, 0.85]), leaf);
    const crown = g.at(g.radial(g.at(frond, [0.55, -0.12, 0], [0, 0, -24]), 5, 15), [x, topY, 0]);
    let nuts = null;
    if (p.nuts && g.lod(1)) {
      const n = g.paint(g.sphere(0.06), nut);
      nuts = g.merge(g.at(n, [x + 0.09, topY - 0.08, 0.05]), g.lod(0) && g.at(n, [x - 0.06, topY - 0.08, -0.08]));
    }
    return g.merge(...parts, crown, nuts);
  },
});
