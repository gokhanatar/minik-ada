import { defineRecipe } from "../../packages/geo/src/index";

// A-frame chalkboard sign: two slanted wooden frames with a dark board face inside each (no text).
export default defineRecipe({
  id: "deco.sign.chalk_board_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["sign", "chalkboard", "aframe", "wood"],
  params: {
    heightU: { min: 11, max: 14, step: 1, default: 12 },
  },
  build(g, p) {
    const H = p.heightU / 16;
    const wood = g.color("clay", 2);
    const slate = g.color("grass", 4);
    const tilt = 13;
    const frame = g.paint(g.roundedBox([0.5, H, 0.05], g.P1), wood);
    const face = g.paint(g.roundedBox([0.38, H * 0.68, 0.06], g.P1), slate);
    const panel = g.merge(frame, g.lod(1) && g.at(face, [0, 0.04, 0]));
    const dz = Math.sin((tilt * Math.PI) / 180) * (H / 2);
    const front = g.at(panel, [0, H / 2, dz], [tilt, 0, 0]);
    const back = g.at(panel, [0, H / 2, -dz], [-tilt, 0, 0]);
    const hinge = g.lod(0) && g.at(g.paint(g.cylinder(0.03, 0.03, 0.44, g.P1), wood), [0, H - 0.02, 0], [0, 0, 90]);
    return g.merge(front, back, hinge);
  },
});
