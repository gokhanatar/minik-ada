import { defineRecipe } from "../../packages/geo/src/index";

// Harvest cart: wooden bed, two wheels, drawbar reaching forward, a pile of pumpkins in the bed.
export default defineRecipe({
  id: "deco.event.harvestcart_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["cart", "harvest", "autumn"],
  params: {
    load: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const wood = g.color("clay", 2);
    const dark = g.color("clay", 4);
    const fruit = g.color("apricot", 3);
    const bed = g.stand(g.paint(g.roundedBox([1.1, 0.3, 0.7], g.P1), wood), [0, 0.3, 0]);
    const wheel = g.paint(g.cylinder(0.3, 0.3, 0.08, g.P1), dark);
    const wheels = g.merge(g.at(wheel, [0, 0.3, 0.42], [90, 0, 0]), g.at(wheel, [0, 0.3, -0.42], [90, 0, 0]));
    const handle = g.lod(1) ? g.at(g.paint(g.roundedBox([0.6, 0.06, 0.06], g.P1), dark), [0.8, 0.45, 0], [0, 0, 12]) : null;
    let load = null;
    if (p.load) {
      const pk = g.paint(g.scale(g.sphere(0.16), [1, 0.75, 1]), fruit);
      load = g.merge(g.at(pk, [-0.25, 0.66, 0.1]), g.lod(1) && g.at(pk, [0.2, 0.66, -0.12]), g.lod(1) && g.at(pk, [0, 0.74, 0.05]));
    }
    return g.merge(bed, wheels, handle, load);
  },
});
