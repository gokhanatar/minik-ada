import { bentTube, defineRecipe, um } from "../../packages/geo/src/index";

// Elbow: tight-radius (axis radius = tube diameter) bent tube with a thick collar at each end.
// Arc angle and thickness have handles.
export default defineRecipe({
  id: "part.curve.elbow_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["elbow", "curved", "tube"],
  params: {
    arc: { min: 15, max: 180, step: 15, default: 90 },
    thick: { min: 8, max: 16, step: 4, default: 8 },
  },
  handles: { arc: "bend", thick: "width" },
  build(g, p) {
    const rt = um(p.thick) / 2;
    return bentTube(g, 2 * rt, rt, p.arc, g.color("sky", 2), g.color("sky", 4));
  },
});
