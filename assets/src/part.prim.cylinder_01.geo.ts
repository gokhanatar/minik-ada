import { defineRecipe, faceCenterSockets, familyBevel, FREE_Q, keepHullSockets, um, withSockets, type PartSocket, type PNode } from "../../packages/geo/src/index";

// Cylinder: diameter 16 U, height 16 U. Taper handle (taper); hole ratio
// and section angle (90..360) are variant parameters. With a partial
// section the taper is set to zero; a hollow body keeps a wall >= 1 U.
export default defineRecipe({
  id: "part.prim.cylinder_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["cylinder", "basic", "primitive"],
  params: {
    taper: { min: 0, max: 4, step: 1, default: 0 },
    hole: { min: 0, max: 3, step: 1, default: 0 },
    seg: { min: 0, max: 3, step: 1, default: 3 },
    qx: FREE_Q,
    qy: FREE_Q,
    qz: FREE_Q,
  },
  handles: { taper: "taper" },
  build(g, p) {
    const rx = um(2 * p.qx), rz = um(2 * p.qz), h = um(4 * p.qy);
    const r = Math.min(rx, rz);
    const segDeg = 90 * (p.seg + 1);
    const full = segDeg === 360;
    const minWall = um(1);
    let hole = p.hole;
    while (hole > 0 && r * (1 - hole / 4) < minWall) hole--;
    const ri = (r * hole) / 4;
    let taper = full ? p.taper : 0;
    while (hole > 0 && taper > 0 && (r - ri) * (1 - taper / 4) < minWall) taper--;
    const k = 1 - taper / 4;
    const rTop = r * k;
    const bv = Math.min(familyBevel(Math.min(2 * r, h)), g.P2);
    let m;
    if (full && hole === 0) {
      m = g.cylinder(rTop, r, h, bv);
    } else if (full) {
      const mid = (r + ri) / 2;
      const nodes: PNode[] = [[mid, 0], { p: [r, 0], r: bv }, { p: [rTop, h], r: bv }, { p: [ri * k, h], r: bv }, { p: [ri, 0], r: bv }, [mid, 0]];
      m = g.lathe(nodes);
    } else {
      const outline: PNode[] =
        hole === 0 ? [[0, 0], ...g.arcPath([0, 0], r, 0, segDeg)] : [...g.arcPath([0, 0], r, 0, segDeg), ...g.arcPath([0, 0], ri, segDeg, 0)];
      m = g.rotate(g.extrude(outline, h, { bevel: g.P1 }), [-90, 0, 0]);
    }
    m = g.paint(g.stand(m, [0, 0, 0]), g.color("honey", 2));
    const a = (segDeg / 2) * (Math.PI / 180);
    const rc = full ? 0 : (r + ri) / 2;
    const cx = rc * Math.cos(a), cz = -rc * Math.sin(a);
    const socks: PartSocket[] = [
      { id: "top", type: hole > 0 && full ? "hole" : rTop > 0 ? "flat" : "peg", pos: [cx, h, cz], normal: "+y" },
      { id: "bottom", type: hole > 0 && full ? "hole" : "flat", pos: [cx, 0, cz], normal: "-y" },
    ];
    if (full && taper === 0) {
      socks.push(...faceCenterSockets(m, { "+x": "flat", "-x": "flat", "+z": "flat", "-z": "flat" }));
    } else if (!full) {
      // cut faces: the angle-0 plane (z = 0, +z) and, for a quarter section, the x = 0 plane (-x)
      socks.push({ id: "cut0", type: "flat", pos: [segDeg === 180 ? 0 : (r + ri) / 2, h / 2, 0], normal: "+z" });
      if (segDeg === 90) socks.push({ id: "cut1", type: "flat", pos: [0, h / 2, -(r + ri) / 2], normal: "-x" });
    }
    const out = keepHullSockets(withSockets(m, socks));
    return rx === rz ? out : g.scale(out, [rx / r, 1, rz / r]);
  },
});
