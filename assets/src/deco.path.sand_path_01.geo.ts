import { defineRecipe } from "../../packages/geo/src/index";

// Kum yol (hücre çizimi): bal tonlu ince taban, rüzgarın çizdiği yumuşak kum dalgacıkları.
export default defineRecipe({
  id: "deco.path.sand_path_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["path", "sand", "beach", "line", "cell", "path_sand"],
  params: {
    ripples: { min: 2, max: 3, step: 1, default: 3 },
  },
  build(g, p) {
    const base = g.color("honey", 1);
    const ridge = g.color("honey", 2);
    const slab = g.stand(g.paint(g.roundedBox([1, 0.05, 1], g.P1), base), [0, 0, 0]);
    const zs = p.ripples === 3 ? [-0.3, 0, 0.3] : [-0.18, 0.18];
    const lens = [0.62, 0.78, 0.54];
    const rip = zs.map((z, i) =>
      (i === 0 || g.lod(1)) && g.stand(g.paint(g.roundedBox([lens[i] ?? 0.6, 0.025, 0.06], g.P1), ridge), [(i - 1) * 0.06, 0.04, z], [0, 6 - 6 * i, 0]),
    );
    return g.merge(slab, ...rip);
  },
});
