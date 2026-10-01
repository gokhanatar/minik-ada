import { defineRecipe, FREE_Q, um, withHullSockets, type PartSocket, type PNode } from "../../packages/geo/src/index";

// Kubbe (yarım küre): çap 16 U, yükseklik 8 U. Delik oranı değişken parametre: içi oyuk kabuk
// (duvar >= 1 U). Tabanı pahlı halka.
export default defineRecipe({
  id: "part.prim.dome_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["dome", "basic", "primitive"],
  params: {
    hole: { min: 0, max: 3, step: 1, default: 0 },
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  build(g, p) {
    const rx = um(2 * p.qx), rz = um(2 * p.qz), hy = um(2 * p.qy);
    const r = Math.min(rx, rz);
    let hole = p.hole;
    while (hole > 0 && r * (1 - hole / 4) < um(1)) hole--;
    const ri = (r * hole) / 4;
    const bv = Math.min(g.P2, (r - ri) / 2.5);
    const n = g.detail === 0 ? 6 : g.detail === 1 ? 3 : 2;
    const outer: PNode[] = [];
    for (let k = 1; k <= n; k++) {
      const a = (Math.PI / 2) * (k / n);
      outer.push({ p: [r * Math.cos(a), r * Math.sin(a)], n: [Math.cos(a), Math.sin(a)] });
    }
    let nodes: PNode[];
    if (hole === 0) {
      nodes = [[0, 0], { p: [r, 0], r: bv }, ...outer];
    } else {
      const inner: PNode[] = [];
      for (let k = 0; k < n; k++) {
        const a = (Math.PI / 2) * (1 - k / n);
        inner.push({ p: [ri * Math.cos(a), ri * Math.sin(a)], n: [-Math.cos(a), -Math.sin(a)] });
      }
      nodes = [...inner, { p: [ri, 0], r: bv }, { p: [r, 0], r: bv }, ...outer];
    }
    const m = g.paint(g.lathe(nodes), g.color("lagoon", 2));
    const socks: PartSocket[] = [{ id: "top", type: "flat", pos: [0, r, 0], normal: "+y" }];
    if (hole === 0) socks.push({ id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" });
    else {
      const rm = (r + ri) / 2;
      socks.push(
        { id: "bottom", type: "flat", pos: [rm, 0, 0], normal: "-y" },
        { id: "bottom1", type: "flat", pos: [-rm, 0, 0], normal: "-y" },
        { id: "bottom2", type: "flat", pos: [0, 0, rm], normal: "-y" },
        { id: "bottom3", type: "flat", pos: [0, 0, -rm], normal: "-y" },
      );
    }
    const out = withHullSockets(m, socks);
    return rx === r && rz === r && hy === r ? out : g.scale(out, [rx / r, hy / r, rz / r]);
  },
});
