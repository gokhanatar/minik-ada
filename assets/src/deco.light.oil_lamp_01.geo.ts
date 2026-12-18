import { defineRecipe } from "../../packages/geo/src/index";

// Oil lamp: footed clay lamp, spout reaching sideways, flame at the tip of the spout.
export default defineRecipe({
  id: "deco.light.oil_lamp_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["lamp", "light", "oil", "small"],
  params: {
    stemU: { min: 2, max: 4, step: 1, default: 3 },
  },
  build(g, p) {
    const clay = g.color("apricot", 3);
    const rim = g.color("apricot", 4);
    const glow = g.emit("warm");
    const s = p.stemU / 16;
    const body = g.lathe([
      { p: [0, 0], c: rim },
      { p: [0.08, 0], r: g.P1 },
      { p: [0.07, 0.03], r: g.P1, c: clay },
      { p: [0.035, 0.05], r: g.P1 },
      { p: [0.035, 0.05 + s], r: g.P1 },
      { p: [0.12, 0.09 + s], r: g.P1 },
      { p: [0.1, 0.15 + s], r: g.P1, c: rim },
      [0, 0.14 + s],
    ]);
    const spout = g.at(g.paint(g.capsule(0.035, 0.16), clay), [0.11, 0.12 + s, 0], [0, 0, 70]);
    const flame = g.at(g.lathe([{ p: [0, 0], c: glow }, { p: [0.03, 0.03] }, { p: [0.018, 0.07] }, [0, 0.1]]), [0.18, 0.14 + s, 0]);
    let m = g.merge(body, spout, flame);
    m = g.markLight(m, "flame", [0.18, 0.18 + s, 0]);
    return m;
  },
});
