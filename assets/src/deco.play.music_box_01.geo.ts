import { defineRecipe } from "../../packages/geo/src/index";

// Müzik kutusu: kaide üstünde tombul kutu, açık kapak, yan kurma kolu, içinde dönen küçük figür.
export default defineRecipe({
  id: "deco.play.music_box_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["music", "box", "play", "toy"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["lilac", "sky", "mint"] as const;
    const main = g.color(tones[p.tone] ?? "lilac", 2);
    const trim = g.color("honey", 2);
    const plinthC = g.color("honey", 3);
    const plinth = g.stand(g.paint(g.roundedBox([0.52, 0.12, 0.4], g.P1), plinthC), [0, 0, 0]);
    const box = g.stand(g.paint(g.roundedBox([0.44, 0.24, 0.32], g.P1), main), [0, 0.12, 0]);
    const lid = g.at(g.paint(g.roundedBox([0.44, 0.04, 0.32], g.P1), main), [0, 0.5, -0.2], [-75, 0, 0]);
    const crank = g.lod(1) && g.at(g.paint(g.cylinder(0.015, 0.015, 0.1, g.P1), trim), [0.26, 0.25, 0], [0, 0, 90]);
    const knob = g.lod(1) && g.at(g.paint(g.sphere(0.03), trim), [0.31, 0.28, 0]);
    const dancer = g.merge(
      g.stand(g.paint(g.cone(0.05, 0.1, g.P1), trim), [0, 0.36, 0]),
      g.lod(1) && g.at(g.paint(g.sphere(0.03), trim), [0, 0.48, 0]),
    );
    const m = g.merge(plinth, box, lid, crank, knob, dancer);
    return g.markInteraction(m, "wind", "use", [0, 0, 0.5], 180);
  },
});
