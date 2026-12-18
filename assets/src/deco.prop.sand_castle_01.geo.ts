import { defineRecipe } from "../../packages/geo/src/index";

// Sandcastle: sand base, four corner towers, a tall tower in the middle, small pennant on top.
export default defineRecipe({
  id: "deco.prop.sand_castle_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["sandcastle", "beach", "tropical", "prop"],
  params: {
    towers: { min: 2, max: 4, step: 2, default: 4 },
  },
  build(g, p) {
    const sand = g.color("honey", 2);
    const wet = g.color("honey", 3);
    const flag = g.color("coral", 2);
    const base = g.stand(g.paint(g.roundedBox([0.46, 0.1, 0.46], g.P1), wet), [0, 0, 0]);
    const keep = g.stand(g.paint(g.cylinder(0.1, 0.12, 0.26, g.P1), sand), [0, 0.08, 0]);
    const keepTop = g.stand(g.paint(g.cone(0.11, 0.1, g.P1), wet), [0, 0.33, 0]);
    const tower = g.paint(g.cylinder(0.06, 0.07, 0.16, g.P1), sand);
    const spots: [number, number][] =
      p.towers === 4 ? [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]] : [[-0.15, 0.15], [0.15, 0.15]];
    const towers = spots.map(([x, z]) => g.stand(tower, [x, 0.08, z]));
    const pole = g.lod(1) && g.stand(g.paint(g.cylinder(0.008, 0.008, 0.12, g.P1), wet), [0, 0.41, 0]);
    const pennant = g.lod(1) && g.at(g.paint(g.extrude([[0, 0], [0.08, 0.03], [0, 0.06]], 0.04, { bevel: g.P1 }), flag), [0.01, 0.47, 0]);
    return g.merge(base, keep, keepTop, ...towers, pole, pennant);
  },
});
