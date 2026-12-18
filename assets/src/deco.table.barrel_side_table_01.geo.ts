import { defineRecipe } from "../../packages/geo/src/index";

// Barrel side table: bulging wooden barrel, two metal hoops, overhanging round top.
export default defineRecipe({
  id: "deco.table.barrel_side_table_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["table", "barrel", "wood", "surface"],
  params: {
    heightU: { min: 8, max: 10, step: 1, default: 9 },
  },
  build(g, p) {
    const wood = g.color("clay", 3);
    const hoop = g.color("pebble", 4);
    const topC = g.color("clay", 2);
    const H = p.heightU / 16;
    const barrel = g.lathe([
      { p: [0, 0], c: wood },
      { p: [0.19, 0], r: g.P1 },
      { p: [0.2, H * 0.18], c: hoop },
      { p: [0.21, H * 0.26], c: wood },
      { p: [0.23, H * 0.5] },
      { p: [0.21, H * 0.74], c: hoop },
      { p: [0.2, H * 0.82], c: wood },
      { p: [0.19, H], r: g.P1 },
      [0, H],
    ]);
    const slab = g.stand(g.paint(g.cylinder(0.3, 0.29, 0.08, g.P1), topC), [0, H - 0.02, 0]);
    const m = g.merge(barrel, slab);
    return g.markSurface(m, "top", [0, H + 0.06, 0], [0.4, 0.4]);
  },
});
