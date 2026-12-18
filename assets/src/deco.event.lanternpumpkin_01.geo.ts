import { defineRecipe } from "../../packages/geo/src/index";

// Lantern pumpkin: flattened orange body, glowing round window in front, stem (gives light at night).
export default defineRecipe({
  id: "deco.event.lanternpumpkin_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["pumpkin", "lantern", "light", "harvest", "autumn"],
  params: {
    sizeU: { min: 5, max: 7, step: 1, default: 6 },
  },
  build(g, p) {
    const skin = g.color("apricot", 3);
    const stem = g.color("sprout", 3);
    const glow = g.emit("warm");
    const R = p.sizeU / 32;
    const body = g.at(g.paint(g.scale(g.sphere(R), [1, 0.75, 1]), skin), [0, R * 0.75, 0]);
    const window = g.at(g.paint(g.scale(g.sphere(R * 0.32), [1, 1, 0.4]), glow), [0, R * 0.78, R * 0.88]);
    const cap = g.lod(1) ? g.at(g.paint(g.cylinder(0.03, 0.04, 0.08), stem), [0, R * 1.42, 0]) : null;
    let m = g.flattenBase(g.merge(body, window, cap));
    m = g.markLight(m, "glow", [0, R * 0.75, 0]);
    return m;
  },
});
