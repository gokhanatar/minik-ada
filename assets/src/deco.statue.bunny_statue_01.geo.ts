import { defineRecipe } from "../../packages/geo/src/index";

// Tavşan heykeli: yuvarlak kaide üstünde oturan tombul tavşan, dik ya da yatık kulaklar.
export default defineRecipe({
  id: "deco.statue.bunny_statue_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["statue", "bunny", "stone"],
  params: {
    tone: { min: 0, max: 2, step: 1, default: 0 },
    ears: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const tones = ["pebble", "lilac", "mint"] as const;
    const body = g.color(tones[p.tone] ?? "pebble", 1);
    const base = g.color("pebble", 3);
    const ped = g.stand(g.paint(g.cylinder(0.2, 0.23, 0.12, g.P1), base), [0, 0, 0]);
    const torso = g.stand(g.paint(g.scale(g.sphere(0.16), [1, 1.1, 0.95]), body), [0, 0.11, 0]);
    const head = g.at(g.paint(g.sphere(0.11), body), [0, 0.5, 0.05]);
    const ear = g.paint(g.capsule(0.04, 0.22), body);
    const tilt = p.ears ? 8 : 55;
    const ears = g.merge(
      g.at(ear, [-0.05, 0.66, 0.02], [0, 0, tilt]),
      g.at(ear, [0.05, 0.66, 0.02], [0, 0, -tilt]),
    );
    const tail = g.lod(0) && g.at(g.paint(g.sphere(0.05), body), [0, 0.2, -0.16]);
    const foot = g.paint(g.scale(g.sphere(0.05), [1, 0.6, 1.4]), body);
    const feet = g.lod(1) && g.merge(g.at(foot, [-0.08, 0.14, 0.12]), g.at(foot, [0.08, 0.14, 0.12]));
    return g.merge(ped, torso, head, ears, tail, feet);
  },
});
