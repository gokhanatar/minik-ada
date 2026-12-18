import { defineRecipe } from "../../packages/geo/src/index";

// Rope suspension bridge section (1 cell, along x): spaced cross planks, two load-bearing ropes below, sagging handrail ropes on the sides.
export default defineRecipe({
  id: "deco.bridge.rope_bridge_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["bridge", "rope", "wood", "tropical", "line", "cell", "bridge_rope"],
  params: {
    planks: { min: 3, max: 4, step: 1, default: 4 },
  },
  build(g, p) {
    const wood = g.color("clay", 2);
    const ropeC = g.color("honey", 2);
    const n = p.planks;
    const planks = Array.from({ length: n }, (_, i) => {
      const x = -0.5 + (i + 0.5) / n;
      return g.stand(g.paint(g.roundedBox([0.17, 0.05, 0.82], g.P1), wood), [x, 0.03, 0]);
    });
    const under = (z: number) => g.at(g.paint(g.capsule(0.03, 1), ropeC), [0, 0.03, z], [0, 0, 90]);
    const seg = g.detail === 0 ? 8 : 4;
    const hand = (z: number) => {
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= seg; i++) {
        const x = -0.47 + (0.94 * i) / seg;
        pts.push([x, 0.58 - Math.sin(((x + 0.47) / 0.94) * Math.PI) * 0.06, z]);
      }
      return g.paint(g.sweep(g.ngon(g.detail === 0 ? 6 : 4, 0.03), pts, { caps: true }), ropeC);
    };
    const hanger = (z: number) => g.lod(1) && g.stand(g.paint(g.capsule(0.02, 0.5), ropeC), [0, 0.03, z]);
    return g.merge(...planks, under(0.3), under(-0.3), hand(0.44), hand(-0.44), hanger(0.44), hanger(-0.44));
  },
});
