import type { AxisDir } from "./derive";
import { DEG } from "./math";
import type { Mesh } from "./mesh";
import type { PaletteColor } from "./palette";
import type { PNode } from "./profile";
import { arcSegs, type Detail } from "./quality";
import { cellCenters, keepHullSockets, um, withSockets, type PartSocket } from "./part";
import type { BuildCtx } from "./recipe";

export interface Opening {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

/**
 * The opening path goes up from (x0, y0), over the top and down to (x1, y0) (left to right). For a window
 * hole it closes at the bottom; for a door opening it is added to the outer perimeter. Shape: 0 rectangle,
 * 1 segmental arch, 2 semicircular top.
 */
export function openingPath(kind: number, x0: number, x1: number, y0: number, y1: number, detail: Detail): PNode[] {
  if (kind <= 0) return [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];
  const w = x1 - x0;
  const rv = kind === 1 ? Math.min(w / 2, (y1 - y0) / 2) / 2 : Math.min(w / 2, y1 - y0 - um(2));
  const yb = y1 - rv;
  const n = Math.max(2, 2 * Math.ceil(arcSegs(w / 2, 180, detail) / 2));
  const out: PNode[] = [[x0, y0]];
  for (let k = 0; k <= n; k++) {
    const a = Math.PI * (1 - k / n);
    out.push({ p: [(x0 + x1) / 2 + (w / 2) * Math.cos(a), yb + rv * Math.sin(a)], smooth: true });
  }
  out.push([x1, y0]);
  return out;
}

/**
 * Sockets of a wall-shaped part (length along x, thickness z, base y = 0): `ridge` on top
 * (a roof/wall sits on it), `flat` at the bottom, `rail` at the ends, `flat` on both faces; if there is an opening, a `frame`
 * at the opening center on the front face (a window/door attaches with its `insert` socket) and the bottom/face sockets falling into the opening are skipped.
 */
export function wallSockets(L: number, H: number, T: number, opening?: Opening): PartSocket[] {
  const out: PartSocket[] = [];
  const inOpen = (x: number, y: number) => !!opening && x > opening.x0 - um(2) && x < opening.x1 + um(2) && y > opening.y0 - um(2) && y < opening.y1 + um(2);
  const tops = cellCenters(L, 4);
  tops.forEach((x, i) => out.push({ id: i ? `top${i}` : "top", type: "ridge", pos: [x, H, 0], normal: "+y" }));
  tops.filter((x) => !inOpen(x, 0)).forEach((x, i) => out.push({ id: i ? `bottom${i}` : "bottom", type: "flat", pos: [x, 0, 0], normal: "-y" }));
  out.push({ id: "end_e", type: "rail", pos: [L / 2, H / 2, 0], normal: "+x" }, { id: "end_w", type: "rail", pos: [-L / 2, H / 2, 0], normal: "-x" });
  cellCenters(L, 2)
    .filter((x) => !inOpen(x, H / 2))
    .forEach((x, i) => {
      out.push({ id: i ? `s${i}` : "s", type: "flat", pos: [x, H / 2, T / 2], normal: "+z" }, { id: i ? `n${i}` : "n", type: "flat", pos: [x, H / 2, -T / 2], normal: "-z" });
    });
  if (opening) out.push({ id: "opening", type: "frame", pos: [(opening.x0 + opening.x1) / 2, (opening.y0 + opening.y1) / 2, T / 2], normal: "+z" });
  return out;
}

/**
 * Bent tube (pipe, elbow): a torus arc in the XZ plane, with beveled collars at its open ends (the flat cap
 * edge is not visible). The start end faces -x; the end gets a rail socket if its direction sits on an axis.
 * Flat sockets top/bottom for a full ring. Base y = 0.
 */
export function bentTube(g: BuildCtx, R: number, rt: number, arcDeg: number, body: PaletteColor, ring: PaletteColor): Mesh {
  const a = arcDeg * DEG;
  const full = arcDeg >= 360;
  const cl = Math.min(um(2), (R * a) / 4);
  const rc = rt + um(1);
  const collar = g.paint(g.cylinder(rc, rc, cl, g.P1), ring);
  // arc point at angle u (R cos u, 0, -R sin u), tangent in the increasing-u direction (-sin u, 0, -cos u)
  const place = (u: number, along: number): Mesh =>
    g.at(collar, [R * Math.cos(u) - Math.sin(u) * along, 0, -R * Math.sin(u) - Math.cos(u) * along], [90, u / DEG, 0]);
  const tube = g.paint(g.torus(R, rt, arcDeg), body);
  const mesh = full ? tube : g.merge(tube, place(0, cl / 2), place(a, -cl / 2));
  const socks: PartSocket[] = [];
  if (full) {
    socks.push({ id: "top", type: "flat", pos: [R, rt, 0], normal: "+y" }, { id: "bottom", type: "flat", pos: [R, -rt, 0], normal: "-y" });
  } else {
    // after a -90 degree yaw: start outer normal +z -> -x; end tangent (cos a, -sin a)
    socks.push({ id: "start", type: "rail", pos: [R, 0, 0], normal: "-x" });
    const ex = Math.cos(a), ez = -Math.sin(a);
    const d: AxisDir | null = Math.abs(ex) > 0.999 ? (ex > 0 ? "+x" : "-x") : Math.abs(ez) > 0.999 ? (ez > 0 ? "+z" : "-z") : null;
    if (d) socks.push({ id: "end", type: "rail", pos: [R * Math.cos(a), 0, -R * Math.sin(a)], normal: d });
  }
  const turned = g.rotate(withSockets(mesh, socks), [0, -90, 0]);
  return keepHullSockets(g.stand(turned, [0, 0, 0]));
}

/**
 * Door (opening family): frame (overhangs 1 U on top and sides) + `n` leaves; shape 0 plank, 1 paneled,
 * 2 porthole. Base y = 0, frame back face z = -1 U. A pin on the back face that plugs into the opening, hinges on the sides.
 */
export function doorLeaves(g: BuildCtx, W: number, n: 1 | 2, style: number): [Mesh, PartSocket[]] {
  const H = um(24), b = um(1), fd = um(2), ld = um(1.5);
  const frameCol = g.color("pebble", 1), wood = g.color("clay", 3), dark = g.color("clay", 4), knobCol = g.color("honey", 2);
  const frame = g.paint(g.extrude([[-W / 2 - b, 0], [-W / 2, 0], [-W / 2, H], [W / 2, H], [W / 2, 0], [W / 2 + b, 0], [W / 2 + b, H + b], [-W / 2 - b, H + b]], fd, { bevel: g.P1 }), frameCol);
  const lw = W / n;
  const zl = -fd / 2 + ld / 2;
  const parts: Mesh[] = [frame];
  for (let i = 0; i < n; i++) {
    const cx = -W / 2 + lw / 2 + i * lw;
    if (style === 0) {
      const pw = lw / 3;
      for (let k = 0; k < 3; k++) parts.push(g.stand(g.paint(g.roundedBox([pw, H, ld], g.P1), wood), [cx - lw / 2 + pw / 2 + k * pw, 0, zl]));
    } else {
      parts.push(g.stand(g.paint(g.roundedBox([lw, H, ld], g.P1), wood), [cx, 0, zl]));
      if (style === 1) {
        const pnl = g.paint(g.roundedBox([lw - um(4), um(8), um(1)], g.P1), dark);
        parts.push(g.stand(pnl, [cx, um(3), zl + ld / 2]), g.stand(pnl, [cx, um(13), zl + ld / 2]));
      } else {
        const glass = g.at(g.paint(g.cylinder(um(2.5), um(2.5), um(1), g.P1), g.color("lagoon", 1)), [cx, um(17), zl + ld / 2], [90, 0, 0]);
        const rim = g.at(g.paint(g.torus(um(2.5), um(0.6)), dark), [cx, um(17), zl + ld / 2 + um(0.3)], [90, 0, 0]);
        parts.push(glass, rim);
      }
    }
    const kx = n === 1 ? W / 2 - um(2.5) : cx + (i === 0 ? lw / 2 - um(1.5) : -lw / 2 + um(1.5));
    parts.push(g.at(g.paint(g.sphere(um(0.9)), knobCol), [kx, um(11), zl + ld / 2 + um(0.6)]));
  }
  const m = g.merge(...parts);
  const socks: PartSocket[] = [
    { id: "insert", type: "insert", pos: [0, H / 2, -fd / 2], normal: "-z" },
    { id: "hinge_w", type: "hinge", pos: [-W / 2 - b, H / 2, 0], normal: "-x" },
    { id: "bottom", type: "flat", pos: [0, 0, zl], normal: "-y" },
  ];
  if (n === 2) socks.push({ id: "hinge_e", type: "hinge", pos: [W / 2 + b, H / 2, 0], normal: "+x" });
  return [m, socks];
}
