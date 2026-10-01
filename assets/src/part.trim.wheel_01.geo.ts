import { defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Tekerlek: tombul lastik (simit), göbek ve parmaklar; dingil z ekseninde. Yarıçap, parmak adedi
// ve genişlik tutamaçlı. Göbeğin iki yüzünde dingil deliği (Canlandır "dön" pivotu).
export default defineRecipe({
  id: "part.trim.wheel_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["wheel", "mechanic", "trim"],
  params: {
    radius: { min: 8, max: 32, step: 4, default: 12 },
    spokes: { min: 3, max: 12, step: 1, default: 6 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
  },
  handles: { radius: "width", spokes: "steps", thick: "width" },
  build(g, p) {
    const R = um(p.radius), T = um(p.thick);
    const rt = Math.min(T / 2 + um(0.5), R * 0.3);
    const tyre = g.at(g.paint(g.torus(R - rt, rt), g.color("pebble", 4)), [0, R, 0], [90, 0, 0]);
    const hubR = Math.max(um(2), R * 0.18), hubL = T + um(2);
    const hub = g.at(g.paint(g.cylinder(hubR, hubR, hubL, g.P1), g.color("honey", 3)), [0, R, 0], [90, 0, 0]);
    const sl = R - rt - hubR + um(1);
    const spoke = g.paint(g.roundedBox([um(1.2), sl, Math.min(T, um(1.5))], g.P1), g.color("clay", 3));
    const parts: Mesh[] = [tyre, hub];
    for (let i = 0; i < p.spokes; i++) {
      const a = (360 * i) / p.spokes;
      const rad = (a * Math.PI) / 180;
      const d = hubR + sl / 2 - um(0.5);
      parts.push(g.at(spoke, [-Math.sin(rad) * d, R + Math.cos(rad) * d, 0], [0, 0, a]));
    }
    const socks: PartSocket[] = [
      { id: "axle_s", type: "hole", pos: [0, R, hubL / 2], normal: "+z" },
      { id: "axle_n", type: "hole", pos: [0, R, -hubL / 2], normal: "-z" },
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
