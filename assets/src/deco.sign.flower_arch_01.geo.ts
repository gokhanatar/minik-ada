import { defineRecipe } from "../../packages/geo/src/index";

// Flowered garden arch: two wooden bow arches with clumps of leaves between them and colorful flowers on top.
export default defineRecipe({
  id: "deco.sign.flower_arch_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["sign", "arch", "flower", "garden"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const wood = g.color("pebble", 1);
    const leaf = g.color("grass", 2);
    const flowerTones = ["coral", "lilac", "honey"] as const;
    const flower = g.color(flowerTones[p.tone] ?? "coral", 2);
    const span = 1.2;
    const legs = 1.25;
    const arc = g.paint(g.arch(span, 0.55, 0.09, 0.09, { legs }), wood);
    const arches = g.merge(g.at(arc, [0, 0, 0.17]), g.at(arc, [0, 0, -0.17]));
    const R = span / 2 + 0.045;
    const bunch = g.paint(g.scale(g.sphere(0.13), [1, 0.8, 1.5]), leaf);
    const bloom = g.paint(g.sphere(0.06), flower);
    const parts = [];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * (i + 0.5)) / n;
      const x = Math.cos(a) * R;
      const y = legs + Math.sin(a) * 0.6;
      parts.push(g.at(bunch, [x, y, 0]));
      if (i % 2 === 0 || g.lod(0)) parts.push(g.at(bloom, [x * 1.05, y + 0.09, 0.12 - (i % 2) * 0.24]));
    }
    const side = g.lod(1) && g.merge(g.at(bunch, [-R, 0.85, 0], [0, 0, 90]), g.at(bunch, [R, 0.65, 0], [0, 0, 90]));
    // planter boxes at the feet: they seat the arch on two cells
    const box = g.paint(g.roundedBox([0.66, 0.26, 0.66], g.P1), wood);
    const soil = g.paint(g.scale(g.sphere(0.24), [1.05, 0.35, 1.05]), leaf);
    const planters = g.merge(
      g.stand(box, [-R, 0, 0]),
      g.stand(box, [R, 0, 0]),
      g.lod(1) && g.at(soil, [-R, 0.26, 0]),
      g.lod(1) && g.at(soil, [R, 0.26, 0]),
    );
    return g.merge(arches, ...parts, side, planters);
  },
});
