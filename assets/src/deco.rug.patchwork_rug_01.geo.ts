import { defineRecipe } from "../../packages/geo/src/index";

// Yama halı: dört renkli kare yama yan yana.
export default defineRecipe({
  id: "deco.rug.patchwork_rug_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "patchwork", "square"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const a = g.color(p.tone ? "mint" : "coral", 2);
    const b = g.color(p.tone ? "sky" : "honey", 2);
    const c = g.color(p.tone ? "honey" : "sky", 2);
    const d = g.color(p.tone ? "coral" : "mint", 2);
    const patch = (x: number, z: number, col: ReturnType<typeof g.color>) =>
      g.at(g.paint(g.plate(g.rect(0.46, 0.46), 0.03), col), [x, 0.015, z], [90, 0, 0]);
    return g.merge(patch(-0.24, -0.24, a), patch(0.24, -0.24, b), patch(-0.24, 0.24, c), patch(0.24, 0.24, d));
  },
});
