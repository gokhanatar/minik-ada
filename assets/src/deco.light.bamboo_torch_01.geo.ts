import { defineRecipe } from "../../packages/geo/src/index";

// Bamboo torch: jointed bamboo planted in a stone mound with a bowl and flame at the top.
export default defineRecipe({
  id: "deco.light.bamboo_torch_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["torch", "light", "bamboo", "tropical"],
  params: {
    poleU: { min: 20, max: 26, step: 2, default: 22 },
  },
  build(g, p) {
    const bamboo = g.color("sprout", 2);
    const node = g.color("sprout", 3);
    const bowl = g.color("clay", 3);
    const glow = g.emit("warm");
    const pole = p.poleU / 16;
    const foot = g.stand(g.paint(g.cylinder(0.1, 0.13, 0.1, g.P1), bowl), [0, 0, 0]);
    const stem = g.stand(g.paint(g.cylinder(0.045, 0.05, pole, g.P1), bamboo), [0, 0.08, 0]);
    const ring = g.paint(g.cylinder(0.055, 0.055, 0.08, g.P1), node);
    const rings = g.merge(
      g.at(ring, [0, 0.08 + pole * 0.33, 0]),
      g.at(ring, [0, 0.08 + pole * 0.66, 0]),
      g.lod(0) && g.at(ring, [0, 0.08 + pole * 0.95, 0]),
    );
    const top = 0.08 + pole;
    const cup = g.at(
      g.lathe([{ p: [0, 0], c: bowl }, { p: [0.05, 0], r: g.P1 }, { p: [0.09, 0.1], r: g.P1 }, { p: [0.07, 0.11], r: g.P1 }, [0, 0.1]]),
      [0, top - 0.02, 0],
    );
    const flame = g.at(
      g.lathe([{ p: [0, 0], c: glow }, { p: [0.06, 0.04], r: g.P1 }, { p: [0.03, 0.13] }, [0, 0.2]]),
      [0, top + 0.06, 0],
    );
    let m = g.merge(foot, stem, rings, cup, flame);
    m = g.markLight(m, "flame", [0, top + 0.14, 0]);
    return m;
  },
});
