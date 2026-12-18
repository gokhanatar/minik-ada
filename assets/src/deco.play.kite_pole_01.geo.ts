import { defineRecipe } from "../../packages/geo/src/index";

// Kite pole: pole on a base with a diamond kite tied by a string from the top and a tail with bows.
export default defineRecipe({
  id: "deco.play.kite_pole_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  tags: ["kite", "pole", "play", "beach"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const pole = g.color("pebble", 2);
    const kiteTones = ["coral", "lilac", "sky"] as const;
    const kiteC = g.color(kiteTones[p.tone] ?? "coral", 2);
    const accent = g.color("honey", 2);
    const H = 1.6;
    const base = g.stand(g.paint(g.cylinder(0.14, 0.17, 0.1, g.P1), pole), [0, 0, 0]);
    const mast = g.stand(g.paint(g.cylinder(0.03, 0.035, H, g.P1), pole), [0, 0.08, 0]);
    const top: [number, number] = [0, H + 0.06];
    const kx = 0.42, ky = H + 0.38;
    const len = Math.hypot(kx - top[0], ky - top[1]);
    const ang = (Math.atan2(ky - top[1], kx - top[0]) * 180) / Math.PI;
    const string = g.at(g.paint(g.cylinder(0.008, 0.008, len, g.P1), pole), [(kx + top[0]) / 2, (ky + top[1]) / 2, 0], [0, 0, ang - 90]);
    const diamond = g.plate([[0, -0.26], [0.17, 0], [0, 0.18], [-0.17, 0]], 0.04);
    const kite = g.at(g.paint(diamond, kiteC), [kx, ky + 0.04, 0], [0, 20, -25]);
    const inner = g.lod(1) && g.at(g.paint(g.plate([[0, -0.1], [0.07, 0], [0, 0.07], [-0.07, 0]], 0.04), accent), [kx, ky + 0.04, 0.02], [0, 20, -25]);
    const bow = g.paint(g.plate([[0, -0.045], [0.06, 0], [0, 0.045], [-0.06, 0]], 0.04), accent);
    const bows = g.lod(1) && g.merge(g.at(bow, [kx + 0.06, ky - 0.32, 0]), g.at(bow, [kx + 0.02, ky - 0.46, 0]));
    const m = g.merge(base, mast, string, kite, inner, bows);
    return g.markInteraction(m, "fly", "play", [0, 0, 0.4], 180);
  },
});
