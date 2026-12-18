import { defineRecipe } from "../../packages/geo/src/index";

// Stone garden lamp: plinth, chubby column, glowing stone box, four-sided sloped roof.
export default defineRecipe({
  id: "deco.light.garden_stone_lamp_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["lamp", "light", "stone", "garden"],
  params: {
    pillarU: { min: 5, max: 8, step: 1, default: 6 },
    knob: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const stone = g.color("pebble", 2);
    const dark = g.color("pebble", 3);
    const glow = g.emit("warm");
    const pillar = p.pillarU / 16;
    const base = g.stand(g.paint(g.roundedBox([0.36, 0.1, 0.36], g.P1), dark), [0, 0, 0]);
    const col = g.stand(g.paint(g.cylinder(0.08, 0.1, pillar, g.P1), stone), [0, 0.1, 0]);
    const y1 = 0.1 + pillar;
    const deck = g.stand(g.paint(g.roundedBox([0.3, 0.06, 0.3], g.P1), dark), [0, y1, 0]);
    const core = g.stand(g.paint(g.roundedBox([0.18, 0.16, 0.18], g.P1), glow), [0, y1 + 0.06, 0]);
    const y2 = y1 + 0.22;
    const roof = g.at(
      g.lathe([{ p: [0, 0], c: stone }, { p: [0.24, 0], r: g.P1 }, { p: [0.22, 0.05], r: g.P1 }, { p: [0.05, 0.15], r: g.P1 }, [0, 0.16]], { segments: 4, startDeg: 45 }),
      [0, y2, 0],
    );
    const knob = !!p.knob && g.lod(1) && g.stand(g.paint(g.sphere(0.045), dark), [0, y2 + 0.14, 0]);
    let m = g.merge(base, col, deck, core, roof, knob);
    m = g.markLight(m, "lamp", [0, y1 + 0.14, 0]);
    return m;
  },
});
