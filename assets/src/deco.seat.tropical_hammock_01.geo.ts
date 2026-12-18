import { defineRecipe } from "../../packages/geo/src/index";

// Tropical hammock: two wooden posts with a sagging fabric bed strung between them on ropes.
export default defineRecipe({
  id: "deco.seat.tropical_hammock_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["hammock", "seat", "tropical", "fabric"],
  params: {
    spanU: { min: 32, max: 40, step: 4, default: 36 },
    tone: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const S = p.spanU / 16;
    const wood = g.color("clay", 3);
    const cloth = g.color(p.tone ? "lagoon" : "coral", 2);
    const rope = g.color("honey", 2);
    const H = 1.25;
    const post = g.paint(g.cylinder(0.06, 0.07, H, g.P1), wood);
    const posts = g.merge(g.stand(post, [-S / 2, 0, 0]), g.stand(post, [S / 2, 0, 0]));
    const bedL = S - 0.7;
    const sag = 0.28;
    const bed0 = g.paint(g.superellipsoid([bedL / 2, 0.06, 0.32], 0.5, 0.6), cloth);
    const bed = g.warp(bed0, ([x, y, z]) => [x, y - sag * (1 - ((2 * x) / bedL) ** 2) + 0.12 * Math.abs(z) / 0.32, z]);
    const by = 0.6;
    const bedP = g.at(bed, [0, by, 0]);
    const ropeLen = Math.hypot(0.35, H - 0.1 - by);
    const ang = (Math.atan2(H - 0.1 - by, 0.35) * 180) / Math.PI;
    const r = g.paint(g.cylinder(0.02, 0.02, ropeLen, g.P1), rope);
    const midY = (H - 0.1 + by) / 2;
    const ropes = g.merge(
      g.at(r, [-S / 2 + 0.175, midY, 0], [0, 0, 90 - ang]),
      g.at(r, [S / 2 - 0.175, midY, 0], [0, 0, ang - 90]),
    );
    let m = g.merge(posts, bedP, ropes);
    m = g.markInteraction(m, "seat", "sit", [0, by - sag + 0.06, 0], 0);
    m = g.markInteraction(m, "nap", "sleep", [0, by - sag + 0.06, 0], 90);
    return m;
  },
});
