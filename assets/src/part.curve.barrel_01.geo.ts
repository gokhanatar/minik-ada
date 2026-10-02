import { defineRecipe, faceCenterSockets, FREE_Q, um, withHullSockets, type PartSocket, type PNode } from "../../packages/geo/src/index";

// Fıçı gövde: ortası şişkin torna gövde, iki koyu çember bandı. Şişkinlik tutamacı (incelt),
// delik oranı değişken parametre (içi boş gövde, duvar >= 1 U).
export default defineRecipe({
  id: "part.curve.barrel_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["barrel", "curved", "drum"],
  params: {
    bulge: { min: 0, max: 4, step: 1, default: 2 },
    hole: { min: 0, max: 3, step: 1, default: 0 },
    qx: FREE_Q,
    qy: FREE_Q,
  },
  handles: { bulge: "taper" },
  build(g, p) {
    const R = um(2 * p.qx), H = um(4 * p.qy);
    const rEnd = R * (1 - 0.1 * p.bulge);
    let hole = p.hole;
    while (hole > 0 && rEnd * (1 - hole / 4) < um(1)) hole--;
    const ri = (rEnd * hole) / 4;
    const body = g.color("clay", 2), hoop = g.color("clay", 4);
    const bv = Math.max(g.P1, Math.min(g.P2, (rEnd - ri) / 2.5, H / 4));
    const x = (f: number) => rEnd + (R - rEnd) * Math.sin(Math.PI * f);
    const side: PNode[] = [];
    const fr = [0.15, 0.25, 0.5, 0.75, 0.85];
    const cols = [hoop, body, body, hoop, body];
    fr.forEach((f, i) => side.push({ p: [x(f), H * f], smooth: true, c: cols[i]! }));
    const nodes: PNode[] =
      hole === 0
        ? [{ p: [0, 0], c: body }, { p: [rEnd, 0], r: bv }, ...side, { p: [rEnd, H], r: bv }, [0, H]]
        : [{ p: [(rEnd + ri) / 2, 0], c: body }, { p: [rEnd, 0], r: bv }, ...side, { p: [rEnd, H], r: bv }, { p: [ri, H], r: bv }, { p: [ri, 0], r: bv }, [(rEnd + ri) / 2, 0]];
    const m = g.lathe(nodes);
    const type = hole > 0 ? "hole" : "flat";
    const socks: PartSocket[] = [
      { id: "top", type, pos: [0, H, 0], normal: "+y" },
      { id: "bottom", type, pos: [0, 0, 0], normal: "-y" },
      ...faceCenterSockets(m, { "+x": "flat", "-x": "flat", "+z": "flat", "-z": "flat" }),
    ];
    return withHullSockets(m, socks);
  },
});
