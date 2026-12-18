import { defineRecipe } from "../../packages/geo/src/index";

// String of bulbs: wire sagging between two wooden posts with glowing bulbs hanging from the wire.
export default defineRecipe({
  id: "deco.light.string_lights_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["lights", "light", "string", "party"],
  params: {
    spanU: { min: 24, max: 30, step: 2, default: 26 },
    bulbs: { min: 4, max: 6, step: 1, default: 5 },
  },
  build(g, p) {
    const wood = g.color("clay", 3);
    const wire = g.color("pebble", 4);
    const glow = g.emit("warm");
    const S = p.spanU / 16;
    const H = 1.9;
    const sag = 0.35;
    const post = g.paint(g.cylinder(0.05, 0.055, H, g.P1), wood);
    const foot = g.paint(g.cylinder(0.09, 0.1, 0.1, g.P1), wood);
    const posts = g.merge(
      g.stand(post, [-S / 2, 0, 0]),
      g.stand(post, [S / 2, 0, 0]),
      g.stand(foot, [-S / 2, 0, 0]),
      g.stand(foot, [S / 2, 0, 0]),
    );
    const wy = (x: number) => H - 0.08 - sag * (1 - ((2 * x) / S) ** 2);
    const pts: [number, number, number][] = [];
    const n = g.lod(0) ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const x = -S / 2 + (S * i) / (n - 1);
      pts.push([x, wy(x), 0]);
    }
    const line = g.paint(g.sweep(g.ngon(4, 0.015), pts), wire);
    const bulbParts = [];
    let m = g.merge(posts, line);
    for (let i = 0; i < p.bulbs; i++) {
      const x = -S / 2 + (S * (i + 1)) / (p.bulbs + 1);
      const y = wy(x) - 0.07;
      bulbParts.push(g.at(g.paint(g.sphere(0.045), glow), [x, y, 0]));
      m = g.markLight(m, `bulb_${i}`, [x, y, 0]);
    }
    return g.merge(m, ...bulbParts);
  },
});
