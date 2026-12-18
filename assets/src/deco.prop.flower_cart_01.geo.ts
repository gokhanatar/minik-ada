import { defineRecipe } from "../../packages/geo/src/index";

// Flower cart: single-wheeled wooden barrow with a clump of leaves and colorful flowers inside.
export default defineRecipe({
  id: "deco.prop.flower_cart_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["cart", "wheelbarrow", "flower", "garden", "prop"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const wood = g.color("clay", 2);
    const dark = g.color("clay", 3);
    const leaf = g.color("grass", 2);
    const flowerTones = ["coral", "lilac", "honey"] as const;
    const bloomC = g.color(flowerTones[p.tone] ?? "coral", 2);
    const tray = g.extrude(
      [
        [-0.24, 0],
        [0.18, 0],
        [0.3, 0.2],
        [-0.3, 0.2],
      ],
      0.4,
      { bevel: g.P1 },
    );
    const trayM = g.at(g.paint(tray, wood), [0, 0.22, 0]);
    const wheel = g.at(g.paint(g.cylinder(0.12, 0.12, 0.06, g.P1), dark), [0.34, 0.12, 0], [90, 0, 0]);
    const handle = g.paint(g.roundedBox([0.42, 0.05, 0.05], g.P1), dark);
    const handles = g.merge(g.at(handle, [-0.42, 0.36, 0.15], [0, 0, 12]), g.at(handle, [-0.42, 0.36, -0.15], [0, 0, 12]));
    const leg = g.paint(g.roundedBox([0.05, 0.22, 0.05], g.P1), dark);
    const legs = g.lod(1) && g.merge(g.stand(leg, [-0.2, 0, 0.15]), g.stand(leg, [-0.2, 0, -0.15]));
    const bush = g.at(g.paint(g.scale(g.sphere(0.2), [1.4, 0.55, 0.95]), leaf), [0, 0.43, 0]);
    const bloom = g.paint(g.sphere(0.055), bloomC);
    const blooms = g.merge(
      g.at(bloom, [-0.12, 0.52, 0.07]),
      g.at(bloom, [0.12, 0.52, -0.06]),
      g.lod(0) && g.at(bloom, [0.0, 0.54, 0.1]),
    );
    return g.merge(trayM, wheel, handles, legs, bush, blooms);
  },
});
