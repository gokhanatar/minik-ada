import { defineRecipe } from "../../packages/geo/src/index";

// Fringed kilim: plain base, lengthwise stripe in the middle, wavy light-colored fringe at both ends.
export default defineRecipe({
  id: "deco.rug.fringe_kilim_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["rug", "kilim", "fringe"],
  params: {
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const L = 1.1, W = 0.7;
    const ground = g.color(p.tone ? "sprout" : "lagoon", 2);
    const band = g.color(p.tone ? "sprout" : "lagoon", 3);
    const fringe = g.color("pebble", 1);
    const lay = (m: ReturnType<typeof g.plate>, y: number, x: number, c: ReturnType<typeof g.color>) =>
      g.at(g.paint(m, c), [x, y, 0], [90, 0, 0]);
    const hw = W / 2 - 0.04;
    const x0 = L / 2 - 0.05;
    const n = 8;
    const pts: { p: readonly [number, number]; r?: number; smooth?: boolean }[] = [{ p: [x0, -hw], r: 0 }];
    for (let i = 0; i <= n; i++) {
      const y = -hw + (2 * hw * i) / n;
      const x = L / 2 + (i % 2 ? 0.1 : 0.065);
      pts.push(i === 0 || i === n ? { p: [x, y] } : { p: [x, y], smooth: true });
    }
    pts.push({ p: [x0, hw], r: 0 });
    const tassel = lay(g.plate(pts, 0.02), 0.01, 0, fringe);
    return g.merge(
      lay(g.plate(g.rect(L, W), 0.03), 0.015, 0, ground),
      lay(g.plate(g.rect(L - 0.16, 0.18), 0.03), 0.025, 0, band),
      tassel,
      g.rotate(tassel, [0, 180, 0]),
    );
  },
});
