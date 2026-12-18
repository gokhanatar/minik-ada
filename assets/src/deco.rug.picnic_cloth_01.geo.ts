import { defineRecipe } from "../../packages/geo/src/index";

// Picnic cloth: white square cloth with a checked pattern of two lengthwise and two crosswise stripes.
export default defineRecipe({
  id: "deco.rug.picnic_cloth_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "picnic", "cloth", "check"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const tones = ["coral", "sky", "grass"] as const;
    const base = g.color("pebble", 1);
    const band = g.color(tones[p.tone] ?? "coral", 2);
    const S = 1.4;
    const flat = (w: number, d: number, y: number, x: number, z: number) =>
      g.at(g.paint(g.plate(g.rect(w, d), 0.03), y > 0.02 ? band : base), [x, y, z], [90, 0, 0]);
    const B = 0.2;
    const off = 0.32;
    return g.merge(
      flat(S, S, 0.015, 0, 0),
      flat(S - 0.1, B, 0.022, 0, -off),
      flat(S - 0.1, B, 0.022, 0, off),
      flat(B, S - 0.1, 0.025, -off, 0),
      flat(B, S - 0.1, 0.025, off, 0),
    );
  },
});
