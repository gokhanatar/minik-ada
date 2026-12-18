import { bentTube, DEG, defineRecipe, um } from "../../packages/geo/src/index";

// Pipe: bent tube lying flat (torus arc) with chamfered collars at
// its ends. Arc angle (bend), radius and thickness have handles. Arc
// length is at most 192 U; thickness is kept smaller than the radius.
export default defineRecipe({
  id: "part.curve.pipe_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["pipe", "curved", "tube"],
  params: {
    arc: { min: 15, max: 360, step: 15, default: 90 },
    radius: { min: 8, max: 64, step: 8, default: 16 },
    thick: { min: 4, max: 16, step: 4, default: 8 },
  },
  handles: { arc: "bend", radius: "width", thick: "width" },
  build(g, p) {
    const R = um(p.radius);
    const rt = Math.min(um(p.thick) / 2, R - um(3));
    const arc = Math.min(p.arc, Math.floor(um(192) / R / DEG / 15) * 15);
    return bentTube(g, R, rt, arc, g.color("sky", 3), g.color("sky", 4));
  },
});
