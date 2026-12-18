import { defineRecipe } from "../../packages/geo/src/index";

// Wooden entrance arch: two thick posts, overhanging top beam,
// blank plate beneath it, stone footings at the post bases.
export default defineRecipe({
  id: "deco.sign.entry_arch_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["sign", "arch", "gate", "wood"],
  params: {
    widthU: { min: 20, max: 26, step: 2, default: 22 },
  },
  build(g, p) {
    const W = p.widthU / 16;
    const wood = g.color("clay", 3);
    const beamC = g.color("clay", 2);
    const plate = g.color("honey", 2);
    const H = 1.95;
    const post = g.paint(g.roundedBox([0.16, H, 0.16], g.P1), wood);
    const x = W / 2 - 0.08;
    const posts = g.merge(g.stand(post, [-x, 0, 0]), g.stand(post, [x, 0, 0]));
    const beam = g.at(g.paint(g.roundedBox([W + 0.3, 0.16, 0.22], g.P1), beamC), [0, H + 0.04, 0]);
    const lintel = g.at(g.paint(g.roundedBox([W - 0.2, 0.1, 0.14], g.P1), wood), [0, H - 0.22, 0]);
    const sign = g.at(g.paint(g.roundedBox([W * 0.5, 0.2, 0.06], g.P1), plate), [0, H - 0.1, 0.08]);
    const foot = g.paint(g.roundedBox([0.24, 0.1, 0.24], g.P1), wood);
    const feet = g.lod(1) && g.merge(g.stand(foot, [-x, 0, 0]), g.stand(foot, [x, 0, 0]));
    return g.merge(posts, beam, lintel, sign, feet);
  },
});
