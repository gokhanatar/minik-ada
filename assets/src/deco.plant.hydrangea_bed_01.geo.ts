import { defineRecipe } from "../../packages/geo/src/index";

// Ortanca: alçak yaprak tümseği üstünde iri, yumrulu top çiçek başları.
export default defineRecipe({
  id: "deco.plant.hydrangea_bed_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["flower", "plant", "hydrangea", "bed"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const leaf = g.color("grass", 3);
    const tones = ["sky", "lilac", "coral"] as const;
    const t = tones[p.tone] ?? "sky";
    const bloom = g.color(t, 2);
    const bloomLight = g.color(t, 1);
    const mound = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.24), [1.3, 0.75, 1.25]), 0.025, 4)), -0.06), leaf);
    const head = (c: typeof bloom, s: number) => g.paint(g.lumpy(g.scale(g.sphere(0.12), s), 0.014, 12), c);
    return g.merge(
      g.at(mound, [0, 0.06, 0]),
      g.at(head(bloom, 1), [0.1, 0.24, 0.08]),
      g.at(head(bloomLight, 0.9), [-0.13, 0.22, -0.02]),
      g.lod(0) && g.at(head(bloom, 0.8), [0.02, 0.2, -0.16]),
      g.lod(0) && g.at(head(bloomLight, 0.7), [0.2, 0.14, -0.08]),
    );
  },
});
