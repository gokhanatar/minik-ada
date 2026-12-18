import { defineRecipe } from "../../packages/geo/src/index";

// Water lily pad: notched round leaf lying on the water with a small leaf and a segmented pink flower beside it.
export default defineRecipe({
  id: "deco.water.water_lily_01",
  kitVer: 1,
  sizeClass: "small",
  themed: true,
  tags: ["lily", "water", "plant", "flower"],
  params: {
    bloom: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const leaf = g.color("grass", 2);
    const pad = (R: number) =>
      g.paint(g.lathe([[0, 0], { p: [R, 0], r: g.P1 }, { p: [R, 0.03], r: g.P1 }, [0, 0.03]], { arcDeg: 320, startDeg: 20, caps: true }), leaf);
    const big = g.at(pad(0.2), [-0.06, 0, 0]);
    const small = g.lod(1) && g.at(g.rotate(pad(0.11), [0, 140, 0]), [0.2, 0, 0.12]);
    let flower = null;
    if (p.bloom && g.lod(1)) {
      const petals = g.lathe(
        [[0, 0], { p: [0.08, 0.02], r: g.P1 }, { p: [0.09, 0.09] }, [0, 0.06]],
        { segments: 6, sectors: { count: 6, colors: [g.color("lilac", 2), g.color("lilac", 1)] } },
      );
      flower = g.at(petals, [-0.04, 0.02, -0.02]);
    }
    return g.merge(big, small, flower);
  },
});
