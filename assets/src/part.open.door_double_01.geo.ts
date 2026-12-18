import { defineRecipe, doorLeaves, um, withHullSockets } from "../../packages/geo/src/index";

// Double door: two leaves for a 32 U opening, two hinges, two knockers in the middle. Leaf style is
// a variant parameter (plank / paneled / porthole).
export default defineRecipe({
  id: "part.open.door_double_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["door", "double", "opening", "wood"],
  params: {
    style: { min: 0, max: 2, step: 1, default: 1 },
  },
  build(g, p) {
    return withHullSockets(...doorLeaves(g, um(32), 2, p.style));
  },
});
