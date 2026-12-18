import { defineRecipe } from "../../packages/geo/src/index";

// Garden umbrella: heavy base, thin pole, segmented two-color canopy, ball on top.
export default defineRecipe({
  id: "deco.prop.umbrella_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["umbrella", "parasol", "shade"],
  params: {
    spanU: { min: 11, max: 14, step: 1, default: 13 },
    tone: { min: 0, max: 2, step: 1, default: 0 },
  },
  build(g, p) {
    const baseC = g.color("clay", 3);
    const poleC = g.color("clay", 2);
    const tones = ["coral", "mint", "sky"] as const;
    const tone = tones[p.tone] ?? "coral";
    const a = g.color(tone, 2);
    const b = g.color("honey", 1);
    const R = p.spanU / 16;
    const poleH = 1.86;
    const base = g.stand(g.paint(g.cylinder(0.16, 0.2, 0.08, g.P1), baseC), [0, 0, 0]);
    const pole = g.stand(g.paint(g.cylinder(0.03, 0.03, poleH, g.P1), poleC), [0, 0.04, 0]);
    const canopyY = 1.6;
    const canopyNodes = [
      [0, 0.27] as const,
      { p: [R * 0.52, 0.16] as const, smooth: true },
      { p: [R, 0] as const, r: g.P1 },
      { p: [R, 0.035] as const, r: g.P1 },
      { p: [R * 0.52, 0.23] as const, smooth: true },
      [0, 0.33] as const,
    ];
    const canopy = g.lod(1)
      ? g.lathe(canopyNodes, { sectors: { count: 8, colors: [a, b] } })
      : g.paint(g.lathe(canopyNodes), a);
    const finial = g.lod(1) && g.stand(g.paint(g.sphere(0.04), poleC), [0, canopyY + 0.32, 0]);
    return g.merge(base, pole, g.at(canopy, [0, canopyY, 0]), finial);
  },
});
