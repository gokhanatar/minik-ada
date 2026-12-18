import { defineRecipe } from "../../packages/geo/src/index";

// Scarecrow: wooden post and arms, straw body, round head, pointed hat (Harvest Festival).
export default defineRecipe({
  id: "deco.event.scarecrow_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["scarecrow", "harvest", "autumn"],
  params: {
    heightU: { min: 22, max: 26, step: 2, default: 24 },
  },
  build(g, p) {
    const H = p.heightU / 16;
    const wood = g.color("clay", 3);
    const straw = g.color("honey", 2);
    const hat = g.color("coral", 3);
    const post = g.stand(g.paint(g.roundedBox([0.08, H * 0.8, 0.08], g.P1), wood), [0, 0, 0]);
    const arms = g.at(g.paint(g.roundedBox([0.8, 0.07, 0.07], g.P1), wood), [0, H * 0.62, 0]);
    const body = g.at(g.paint(g.scale(g.sphere(0.17), [1, 1.3, 0.8]), straw), [0, H * 0.58, 0]);
    const head = g.at(g.paint(g.sphere(0.12), straw), [0, H * 0.82, 0]);
    const brim = g.lod(1) ? g.at(g.paint(g.cylinder(0.2, 0.2, 0.04), hat), [0, H * 0.88, 0]) : null;
    const crown = g.at(g.paint(g.cone(0.11, 0.22), hat), [0, H * 0.9, 0]);
    return g.merge(post, arms, body, head, brim, crown);
  },
});
