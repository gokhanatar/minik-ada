import { defineRecipe } from "../../packages/geo/src/index";
import type { PNode } from "../../packages/geo/src/profile";

// Birch: thin trunk with white and dark bands, tall oval light-green crown.
export default defineRecipe({
  id: "deco.plant.birch_tree_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["treeSmall"],
  tags: ["tree", "plant", "birch"],
  params: {
    heightU: { min: 32, max: 38, step: 2, default: 36 },
    lean: { min: 0, max: 2, step: 1, default: 1 },
  },
  build(g, p) {
    const white = g.color("pebble", 1);
    const band = g.color("pebble", 4);
    const leaf = g.color("sprout", 2);
    const leafLight = g.color("sprout", 1);
    const H = p.heightU / 16;
    const crownH = 0.62;
    const top = H - crownH * 2.5;
    const nodes: PNode[] = [{ p: [0, 0], c: white }, { p: [0.11, 0], r: g.P1 }, { p: [0.075, 0.12], smooth: true }];
    for (let i = 1; i <= 3; i++) {
      const y = (top * i) / 4;
      nodes.push({ p: [0.068, y - 0.03], c: band }, { p: [0.068, y + 0.03], c: white });
    }
    nodes.push({ p: [0.06, top + 0.3] }, [0, top + 0.3]);
    const trunk = g.lathe(nodes);
    const crown = g.at(g.paint(g.asym(g.lumpy(g.scale(g.sphere(0.48), [1, crownH * 2.6, 1]), 0.04, 2.6)), leaf), [0, top + crownH * 1.25, 0]);
    const blob = g.paint(g.lumpy(g.scale(g.sphere(0.22), [1, 1.3, 1]), 0.02, 4), leafLight);
    const blobs = g.merge(g.at(blob, [0.36, top + 0.4, 0.15]), g.lod(0) && g.at(g.scale(blob, 0.85), [-0.32, top + 0.65, -0.18]));
    return g.rotate(g.merge(trunk, crown, blobs), [0, 0, -p.lean * 2]);
  },
});
