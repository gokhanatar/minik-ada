import { defineRecipe } from "../../packages/geo/src/index";

// Yuvarlak ağaç: kökü genişleyen gövde, yumrulu taç, iki küçük taç topu, isteğe bağlı elmalar.
export default defineRecipe({
  id: "deco.plant.round_tree_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["treeSmall"],
  tags: ["tree", "plant", "round"],
  params: {
    heightU: { min: 26, max: 34, step: 2, default: 30 },
    fruit: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const bark = g.color("clay", 3);
    const leaf = g.color("grass", 2);
    const leafLight = g.color("grass", 1);
    const apple = g.color("coral", 2);
    const H = p.heightU / 16;
    const crownR = 0.6;
    const crownY = H - crownR * 0.86;
    const trunk = g.paint(
      g.lathe([
        [0, 0],
        { p: [0.17, 0], r: g.P1 },
        { p: [0.1, 0.12], smooth: true },
        { p: [0.085, crownY * 0.6], smooth: true },
        [0.075, crownY],
        [0, crownY],
      ]),
      bark,
    );
    const crown = g.at(g.paint(g.asym(g.lumpy(g.scale(g.sphere(crownR), [1, 0.86, 1]), 0.05, 2.4)), leaf), [0, crownY, 0]);
    const blob = g.paint(g.lumpy(g.sphere(0.24), 0.025, 4), leafLight);
    const blobs = g.merge(
      g.at(blob, [0.46, crownY - 0.28, 0.2]),
      g.lod(1) && g.at(g.scale(blob, 0.9), [-0.36, crownY - 0.2, -0.36]),
    );
    let fruits = null;
    if (p.fruit && g.lod(0)) {
      const a = g.paint(g.sphere(0.045), apple);
      const dirs: [number, number, number][] = [
        [0.62, -0.2, 0.32],
        [-0.5, -0.05, 0.42],
        [0.1, -0.3, -0.62],
      ];
      fruits = g.merge(
        ...dirs.map((d) => {
          const l = Math.hypot(d[0], d[1], d[2]);
          const r = crownR * 1.05;
          return g.at(a, [(d[0] / l) * r, crownY + (d[1] / l) * r * 0.86, (d[2] / l) * r]);
        }),
      );
    }
    return g.merge(trunk, crown, blobs, fruits);
  },
});
