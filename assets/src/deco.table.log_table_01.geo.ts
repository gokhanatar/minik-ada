import { defineRecipe } from "../../packages/geo/src/index";

// Kütük masa: kalın kütük gövde, üstünde geniş kesik kütük dilimi, dibinde kök çıkıntıları.
export default defineRecipe({
  id: "deco.table.log_table_01",
  kitVer: 1,
  sizeClass: "medium",
  proportions: ["table"],
  tags: ["table", "log", "forest", "surface"],
  params: {
    radiusU: { min: 5, max: 7, step: 1, default: 6 },
    roots: { min: 3, max: 4, step: 1, default: 3 },
  },
  build(g, p) {
    const R = p.radiusU / 16;
    const bark = g.color("clay", 3);
    const cut = g.color("clay", 1);
    const H = 0.55;
    const trunk = g.stand(g.paint(g.cylinder(0.17, 0.2, H - 0.1, g.P1), bark), [0, 0, 0]);
    const slab = g.at(
      g.lathe([{ p: [0, 0], c: bark }, { p: [R, 0], r: g.P1 }, { p: [R, 0.1], r: g.P1, c: cut }, [0, 0.1]]),
      [0, H - 0.1, 0],
    );
    const root = g.stand(g.paint(g.scale(g.sphere(0.07), [1.8, 0.8, 1]), bark), [0.2, 0, 0]);
    const roots = g.lod(1) && g.radial(root, p.roots, 20);
    const m = g.merge(trunk, slab, roots);
    return g.markSurface(m, "top", [0, H, 0], [R * 1.4, R * 1.4]);
  },
});
