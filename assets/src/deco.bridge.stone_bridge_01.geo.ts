import { defineRecipe } from "../../packages/geo/src/index";

// Stone arch bridge section (1 cell, along x): round arch body below, deck and low parapet walls on top.
export default defineRecipe({
  id: "deco.bridge.stone_bridge_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["bridge", "stone", "arch", "line", "cell", "bridge_stone"],
  params: {
    parapet: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const body = g.color("pebble", 2);
    const top = g.color("pebble", 1);
    const dark = g.color("pebble", 3);
    const legs = 0.12, rise = 0.22, thick = 0.18;
    const arch = g.stand(g.paint(g.arch(1 - 2 * thick, rise, thick, 0.84, { legs }), body), [0, 0, 0]);
    const deckY = legs + rise + thick;
    const deck = g.stand(g.paint(g.roundedBox([1, 0.1, 0.92], g.P1), top), [0, deckY - 0.02, 0]);
    let walls = null;
    if (p.parapet) {
      const wall = g.paint(g.roundedBox([1, 0.18, 0.1], g.P1), dark);
      walls = g.merge(g.stand(wall, [0, deckY + 0.06, 0.41]), g.stand(wall, [0, deckY + 0.06, -0.41]));
    }
    return g.merge(arch, deck, walls);
  },
});
