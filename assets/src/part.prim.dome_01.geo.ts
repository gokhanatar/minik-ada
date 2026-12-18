import { defineRecipe, FREE_Q, um, withHullSockets, type PartSocket, type PNode } from "../../packages/geo/src/index";

// Dome (hemisphere): diameter 16 U, height 8 U. Hole ratio is a variant parameter: hollow shell
// (wall >= 1 U). Its base is a chamfered ring.
export default defineRecipe({
  id: "part.prim.dome_01",
  kitVer: 1,
  sizeClass: "medium",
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
    while (hole > 0 && Math.min(r, hy) * (1 - hole / 4) < um(1)) hole--;
    const ri = (r * hole) / 4, hi = (hy * hole) / 4;
    const bv = Math.max(g.P1, Math.min(g.P2, (r - ri) / 2.5, hy / 2.5));
    const n = g.detail === 0 ? 6 : g.detail === 1 ? 3 : 2;
    // elliptical profile: along the normal (cos/a, sin/b) (exact; instead of a dome flattened by scaling)
    const ell = (A: number, B: number, a: number, sign: number): PNode => {
      const nn = [Math.cos(a) / A, Math.sin(a) / B];
      const l = Math.hypot(nn[0]!, nn[1]!);
      return { p: [A * Math.cos(a), B * Math.sin(a)], n: [(sign * nn[0]!) / l, (sign * nn[1]!) / l] };
    };
    const outer: PNode[] = [];
    for (let k = 1; k <= n; k++) outer.push(ell(r, hy, (Math.PI / 2) * (k / n), 1));
    let nodes: PNode[];
    if (hole === 0) {
      nodes = [[0, 0], { p: [r, 0], r: bv }, ...outer];
    } else {
      const inner: PNode[] = [];
      for (let k = 0; k < n; k++) inner.push(ell(ri, hi, (Math.PI / 2) * (1 - k / n), -1));
      nodes = [...inner, { p: [ri, 0], r: bv }, { p: [r, 0], r: bv }, ...outer];
    }
    const m = g.paint(g.lathe(nodes), g.color("lagoon", 2));
    const socks: PartSocket[] = [{ id: "top", type: "flat", pos: [0, hy, 0], normal: "+y" }];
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
    return rx === rz ? out : g.scale(out, [rx / r, 1, rz / r]);
  },
});
