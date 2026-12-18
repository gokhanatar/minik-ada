import { defineRecipe } from "../../packages/geo/src/index";

// Sandbox: four wooden edge boards with sand and a small bucket inside.
export default defineRecipe({
  id: "deco.play.sandbox_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["sandbox", "play", "sand"],
  params: {
    sizeU: { min: 20, max: 26, step: 2, default: 22 },
  },
  build(g, p) {
    const S = p.sizeU / 16;
    const wood = g.color("clay", 3);
    const sand = g.color("honey", 1);
    const toy = g.color("coral", 2);
    const sideX = g.paint(g.roundedBox([S, 0.14, 0.07], g.P1), wood);
    const sideZ = g.paint(g.roundedBox([0.07, 0.14, S - 0.14], g.P1), wood);
    const frame = g.merge(g.stand(sideX, [0, 0, S / 2 - 0.035]), g.stand(sideX, [0, 0, -S / 2 + 0.035]), g.stand(sideZ, [S / 2 - 0.035, 0, 0]), g.stand(sideZ, [-S / 2 + 0.035, 0, 0]));
    const fill = g.stand(g.paint(g.roundedBox([S - 0.12, 0.1, S - 0.12], g.P1), sand), [0, 0, 0]);
    const bucket = g.lod(1) && g.stand(g.paint(g.cylinder(0.06, 0.045, 0.09, g.P1), toy), [0.18, 0.1, 0.1]);
    const m = g.merge(frame, fill, bucket);
    return g.markInteraction(m, "dig", "play", [0, 0.12, S / 2 + 0.1], 0);
  },
});
