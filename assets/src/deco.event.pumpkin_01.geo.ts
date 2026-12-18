import { defineRecipe } from "../../packages/geo/src/index";

// Pumpkin: flattened, ribbed orange body; short green stem (Harvest Festival).
export default defineRecipe({
  id: "deco.event.pumpkin_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["pumpkin", "harvest", "autumn"],
  params: {
    sizeU: { min: 5, max: 7, step: 1, default: 6 },
  },
  build(g, p) {
    const skin = g.color("apricot", 3);
    const stem = g.color("sprout", 3);
    const R = p.sizeU / 32;
    const body = g.at(g.paint(g.lumpy(g.scale(g.sphere(R), [1, 0.72, 1]), 0.02, 3), skin), [0, R * 0.72, 0]);
    const cap = g.lod(1) ? g.at(g.paint(g.cylinder(0.03, 0.04, 0.08), stem), [0, R * 1.36, 0]) : null;
    return g.flattenBase(g.merge(body, cap));
  },
});
