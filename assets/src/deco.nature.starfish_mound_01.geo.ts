import { defineRecipe } from "../../packages/geo/src/index";

// Deniz yıldızlı kum tepeciği: tombul kum tepesi, üstüne yaslanmış beş kollu deniz yıldızı.
export default defineRecipe({
  id: "deco.nature.starfish_mound_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["starfish", "sand", "beach", "tropical", "nature"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const sand = g.color("honey", 1);
    const sandDark = g.color("honey", 2);
    const star = g.color(p.tone ? "apricot" : "coral", 2);
    const mound = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.24), [1.45, 0.75, 1.3]), 0.02, 4)), -0.02), sand);
    const arm = g.paint(g.scale(g.sphere(0.06), [1.7, 0.45, 0.75]), star);
    const body = g.merge(g.radial(g.at(arm, [0.08, 0, 0]), 5, 18), g.paint(g.scale(g.sphere(0.05), [1, 0.5, 1]), star));
    const parts = [mound, g.at(body, [0.02, 0.17, 0.02], [-12, 0, 8])];
    if (g.lod(0)) {
      const ripple = g.paint(g.scale(g.sphere(0.06), [1.6, 0.3, 0.6]), sandDark);
      parts.push(g.at(ripple, [0.28, 0.02, -0.14], [0, 30, 0]), g.at(ripple, [-0.26, 0.02, 0.16], [0, -20, 0]));
    }
    return g.merge(...parts);
  },
});
