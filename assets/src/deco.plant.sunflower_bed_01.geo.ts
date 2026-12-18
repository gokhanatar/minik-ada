import { defineRecipe, type Mesh } from "../../packages/geo/src/index";

// Sunflower clump: tall stems, large yellow heads with dark seed centers, leaves on the stems.
export default defineRecipe({
  id: "deco.plant.sunflower_bed_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["flower", "plant", "sunflower", "bed"],
  params: {
    count: { min: 2, max: 3, step: 1, default: 3 },
    heightU: { min: 6, max: 8, step: 1, default: 7 },
  },
  build(g, p) {
    const stemC = g.color("grass", 3);
    const petal = g.color("honey", 2);
    const seed = g.color("clay", 3);
    const H = p.heightU / 16;
    const defs: [number, number, number, number][] = [
      [0, 0, 1, 0],
      [0.14, 0.1, 0.82, 50],
      [-0.12, 0.12, 0.7, -40],
    ];
    const parts: Mesh[] = [];
    defs.slice(0, p.count).forEach(([x, z, k, yaw], i) => {
      const h = H * k;
      const stem = g.stand(g.paint(g.capsule(0.025, h), stemC), [0, 0, 0]);
      const disc = g.at(g.paint(g.scale(g.sphere(0.12), [1, 0.3, 1]), petal), [0, 0, 0]);
      const eye = g.lod(1) && g.at(g.paint(g.scale(g.sphere(0.065), [1, 0.45, 1]), seed), [0, 0.03, 0]);
      const head = g.at(g.merge(disc, eye), [0, h, 0.04], [62, 0, 0]);
      const leaf = (i === 0 || g.lod(0)) && g.lod(1) && g.at(g.paint(g.scale(g.sphere(0.06), [1.6, 0.25, 0.8]), stemC), [0.07, h * 0.45, 0], [0, 0, 20]);
      if (i > 0 && !g.lod(1)) return;
      parts.push(g.at(g.merge(stem, head, leaf), [x, 0, z], [0, yaw, 0]));
    });
    return g.merge(...parts);
  },
});
