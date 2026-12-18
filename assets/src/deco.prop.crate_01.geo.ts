import { defineRecipe } from "../../packages/geo/src/index";

// Crate: chamfered cube body, two wrapping bands, diagonal brace on the front.
export default defineRecipe({
  id: "deco.prop.crate_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["crate", "box", "prop", "wood"],
  params: {
    sizeU: { min: 7, max: 9, step: 1, default: 8 },
    brace: { min: 0, max: 1, step: 1, default: 1 },
  },
  sockets: (p) => [{ id: "top", type: "flat", pos: [0, p.sizeU / 16, 0], normal: "+y" }],
  build(g, p) {
    const s = p.sizeU / 16;
    const body = g.color("clay", 2);
    const band = g.color("clay", 3);
    const box = g.stand(g.paint(g.roundedBox([s, s, s], g.P1), body), [0, 0, 0]);
    const ring = g.paint(g.roundedBox([s + 0.04, 0.08, s + 0.04], g.P1), band);
    const rings = g.merge(g.at(ring, [0, s * 0.2, 0]), g.at(ring, [0, s * 0.8, 0]));
    const brace =
      p.brace && g.lod(1)
        ? g.at(g.paint(g.roundedBox([s * 1.12, 0.08, 0.06], g.P1), band), [0, s / 2, s / 2 + 0.01], [0, 0, 45])
        : null;
    return g.merge(box, rings, brace);
  },
});
