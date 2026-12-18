import { defineRecipe } from "../../packages/geo/src/index";

// Ship's lantern: metal base and cap, glowing glass cylinder, four cage bars, ring handle on top.
export default defineRecipe({
  id: "deco.light.ship_lantern_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["lantern", "light", "metal"],
  params: {
    bars: { min: 3, max: 4, step: 1, default: 4 },
    handle: { min: 0, max: 1, step: 1, default: 1 },
  },
  build(g, p) {
    const metal = g.color("lagoon", 4);
    const trim = g.color("lagoon", 3);
    const glow = g.emit("warm");
    const base = g.stand(g.paint(g.cylinder(0.13, 0.14, 0.07, g.P1), metal), [0, 0, 0]);
    const glass = g.stand(g.paint(g.cylinder(0.09, 0.09, 0.22, g.P1), glow), [0, 0.06, 0]);
    const bar = g.stand(g.paint(g.cylinder(0.02, 0.02, 0.24, g.P1), trim), [0.11, 0.05, 0]);
    const bars = g.radial(bar, p.bars, 45);
    const lid = g.at(
      g.lathe([{ p: [0, 0], c: metal }, { p: [0.14, 0], r: g.P1 }, { p: [0.13, 0.04], r: g.P1 }, { p: [0.05, 0.11], r: g.P1 }, [0, 0.12]]),
      [0, 0.28, 0],
    );
    const ring = !!p.handle && g.lod(0) && g.at(g.paint(g.torus(0.06, 0.02, 180), trim), [0, 0.39, 0], [90, 0, 0]);
    let m = g.merge(base, glass, bars, lid, ring);
    m = g.markLight(m, "lamp", [0, 0.17, 0]);
    return m;
  },
});
