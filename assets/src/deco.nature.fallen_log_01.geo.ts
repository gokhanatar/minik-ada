import { defineRecipe } from "../../packages/geo/src/index";

// Fallen log: lying trunk, growth rings at both ends, short branch stub and a patch of moss.
export default defineRecipe({
  id: "deco.nature.fallen_log_01",
  kitVer: 1,
  sizeClass: "medium",
  themed: true,
  tags: ["log", "wood", "forest", "nature"],
  params: {
    lengthU: { min: 14, max: 20, step: 2, default: 18 },
    moss: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const bark = g.color("clay", 3);
    const wood = g.color("clay", 1);
    const ring = g.color("clay", 2);
    const mossC = g.color("grass", 3);
    const L = p.lengthU / 16;
    const R = 0.17;
    const log = g.lathe([
      { p: [0, 0], c: wood },
      { p: [0.06, 0], c: ring },
      { p: [0.1, 0], c: wood },
      { p: [R, 0], r: g.P1, c: bark },
      { p: [R + 0.01, L * 0.5], smooth: true },
      { p: [R, L], r: g.P1, c: wood },
      { p: [0.1, L], c: ring },
      { p: [0.06, L], c: wood },
      [0, L],
    ]);
    const lying = g.at(g.rotate(log, [0, 0, 90]), [L / 2, R, 0]);
    const stub = g.lod(1) && g.at(g.paint(g.capsule(0.05, 0.2), bark), [0.1, R * 1.7, 0.02], [0, 0, -30]);
    const moss = !!p.moss && g.lod(0) && g.at(g.paint(g.lumpy(g.scale(g.sphere(0.2), [1.1, 0.25, 0.7]), 0.01, 6), mossC), [-0.15, R * 1.9, 0.02]);
    return g.asym(g.merge(lying, stub, moss), 0.02);
  },
});
