import { defineRecipe, doorLeaves, um, withHullSockets } from "../../packages/geo/src/index";

// Door: frame (overhangs 1 U at the top and sides) with a leaf inside; leaf
// style plank / paneled / porthole window. Width handle is 16 or 32 U (matches
// the wall opening), height 24 U. A pin on the back face plugs into the frame
// (into the wall's opening hole), hinge socket on the left side (open/close).
export default defineRecipe({
  id: "part.open.door_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["door", "opening", "wood"],
  params: {
    wid: { min: 16, max: 32, step: 16, default: 16 },
    style: { min: 0, max: 2, step: 1, default: 1 },
  },
  handles: { wid: "width" },
  build(g, p) {
    return withHullSockets(...doorLeaves(g, um(p.wid), 1, p.style));
  },
});
