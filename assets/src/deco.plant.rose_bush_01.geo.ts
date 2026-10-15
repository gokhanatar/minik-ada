import { defineRecipe } from "../../packages/geo/src/index";

// Gül çalısı: yumrulu yaprak tümseği, üstüne serpilmiş katmerli gül tomurcukları.
export default defineRecipe({
  id: "deco.plant.rose_bush_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  proportions: ["bush"],
  tags: ["bush", "plant", "rose", "flower"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const leaf = g.color("grass", 3);
    const tones = ["coral", "lilac", "honey"] as const;
    const t = tones[p.tone] ?? "coral";
    const rose = g.color(t, 2);
    const roseLight = g.color(t, 1);
    const mound = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(0.36), [1.1, 0.9, 1]), 0.035, 3)), -0.14), leaf);
    const bud = (c: typeof rose) =>
      g.merge(g.paint(g.scale(g.sphere(0.06), [1, 0.8, 1]), c), g.lod(0) && g.at(g.paint(g.scale(g.sphere(0.035), [1, 0.8, 1]), roseLight), [0, 0.035, 0]));
    const spots: [number, number, number][] = [
      [0.12, 0.3, 0.12],
      [-0.2, 0.22, 0.22],
      [0.3, 0.1, -0.12],
      [-0.12, 0.25, -0.22],
      [0.05, 0.12, 0.36],
    ];
    const roses = spots.map((s, i) => (i < 2 || g.lod(0) ? g.at(bud(i % 2 ? rose : roseLight), [s[0], s[1] + 0.14, s[2]]) : null));
    return g.merge(mound, ...roses);
  },
});
