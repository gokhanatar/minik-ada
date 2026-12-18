import { defineRecipe } from "../../packages/geo/src/index";

// Reed clump: thin, slightly tilted reed stems rising from the water, two of them topped with brown heads.
export default defineRecipe({
  id: "deco.water.water_reed_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  tags: ["reed", "cattail", "water", "plant"],
  params: {
    heightU: { min: 9, max: 12, step: 1, default: 10 },
  },
  build(g, p) {
    const stem = g.color("sprout", 3);
    const head = g.color("clay", 3);
    const H = p.heightU / 16;
    const reed = (x: number, z: number, h: number, tx: number, tz: number) => g.stand(g.paint(g.capsule(0.025, h), stem), [x, 0, z], [tx, 0, tz]);
    const cat = (x: number, y: number, z: number) => g.at(g.paint(g.scale(g.sphere(0.04), [1, 1.9, 1]), head), [x, y, z]);
    return g.merge(
      reed(0, 0, H, 0, 0),
      reed(0.08, 0.05, H * 0.8, 6, -8),
      reed(-0.08, -0.04, H * 0.7, -6, 9),
      cat(0, H * 0.82, 0),
      g.lod(1) && cat(0.08 + H * 0.8 * 0.11, H * 0.68, 0.05 + H * 0.06),
    );
  },
});
