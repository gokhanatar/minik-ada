import { cosQ14, Q14, rotY, sinQ14 } from "../../shared/fixed";
import { compatible, type PartDef, type V3 } from "./defs";

/**
 * Editor geometry (docs/15 §3.2, §3.8.2, §3.11–3.12). Everything stored is an integer; world
 * boxes are derived with double-resolution (D2) Q14 corners in XZ and with U in Y. Boxes are rectangles with
 * the vertical axis aligned to Y, rotated only by yaw (tilt is an axis permutation).
 *
 * Contact (connection) edge: T1 face contact (gap <= tolerance and overlap area >= 10% of the smaller
 * face) or T2 interpenetration (depth >= 1 U). Corner/edge contact is not a bond.
 * Tolerance: if both boxes' yaw is a multiple of 90 the corners are exact -> 0 U; otherwise 1 U.
 */

export type P2 = [number, number];

export interface PartXf {
  pos: V3;
  yaw: number;
  tilt: number;
  scale: V3;
}

export interface WBox {
  /** D2, 4 corners counterclockwise. */
  poly: P2[];
  y0: number;
  y1: number;
  yaw: number;
  exact: boolean;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** D2^2 alan. */
  area: number;
}

export interface WSocket {
  ix: number;
  type: string;
  size: string;
  capacity: number;
  rollStep: number;
  pos: V3;
  /** Y component of the world normal (-1, 0, 1); if 0, the horizontal angle `ang` (degrees, +Z = 0, +X = 90). */
  ny: number;
  ang: number;
  exact: boolean;
  disabled: boolean;
}

export interface PartGeom {
  pid: number;
  boxes: WBox[];
  sockets: WSocket[];
  grounded: boolean;
  self: boolean;
  /** Tutucu AABB, U: [minX, minY, minZ, maxX, maxY, maxZ]. */
  aabb: [number, number, number, number, number, number];
  exact: boolean;
}

export const tiltV = (t: number, v: V3): V3 => {
  const [x, y, z] = v;
  switch (t) {
    case 1:
      return [x, -y, -z];
    case 2:
      return [-y, x, z];
    case 3:
      return [y, -x, z];
    case 4:
      return [x, z, -y];
    case 5:
      return [x, -z, y];
    default:
      return [x, y, z];
  }
};

const AXIS_OF_KIND: Readonly<Record<string, number>> = { length: 0, height: 1, width: 2 };

/** Axis extension of a shape handle (length/height/width): value / default. */
function stretch(def: PartDef, handles: Readonly<Record<string, number>> | undefined): Array<[number, number]> {
  const f: Array<[number, number]> = [
    [1, 1],
    [1, 1],
    [1, 1],
  ];
  if (!handles) return f;
  for (const h of def.handles) {
    const v = handles[h.id];
    const axis = AXIS_OF_KIND[h.kind];
    if (v === undefined || axis === undefined || h.default <= 0) continue;
    f[axis] = [v, h.default];
  }
  return f;
}

interface LocalFrame {
  f: Array<[number, number]>;
  scale: V3;
  tilt: number;
  dy: number;
}

const lin = (c: number, f: [number, number], q: number) => Math.floor((Math.floor((c * f[0]) / f[1]) * q) / 4);
const toLocal = (fr: LocalFrame, v: V3): V3 => {
  const s: V3 = [lin(v[0], fr.f[0]!, fr.scale[0]), lin(v[1], fr.f[1]!, fr.scale[1]), lin(v[2], fr.f[2]!, fr.scale[2])];
  const t = tiltV(fr.tilt, s);
  return [t[0], t[1] + fr.dy, t[2]];
};

function frameOf(def: PartDef, xf: PartXf, handles: Readonly<Record<string, number>> | undefined): LocalFrame {
  const f = stretch(def, handles);
  const fr: LocalFrame = { f, scale: xf.scale, tilt: xf.tilt, dy: 0 };
  if (xf.tilt === 0) return fr;
  // After tilt the base is re-seated on the pivot plane (an upside-down part does not hang below the pivot).
  let y0 = Infinity;
  let yt = Infinity;
  for (const b of def.boxes) {
    const lo = lin(b.min[1], f[1]!, xf.scale[1]);
    y0 = Math.min(y0, lo);
    const a = tiltV(xf.tilt, [lin(b.min[0], f[0]!, xf.scale[0]), lo, lin(b.min[2], f[2]!, xf.scale[2])]);
    const c = tiltV(xf.tilt, [lin(b.max[0], f[0]!, xf.scale[0]), lin(b.max[1], f[1]!, xf.scale[1]), lin(b.max[2], f[2]!, xf.scale[2])]);
    yt = Math.min(yt, a[1], c[1]);
  }
  fr.dy = y0 - yt;
  return fr;
}

function signedArea(p: P2[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

function worldBox(min: V3, max: V3, boxYaw: number, xf: PartXf): WBox {
  let local: P2[];
  if (boxYaw % 360 !== 0) {
    const cx = min[0] + max[0];
    const cz = min[2] + max[2];
    const hx = max[0] - min[0];
    const hz = max[2] - min[2];
    local = (
      [
        [-hx, -hz],
        [hx, -hz],
        [hx, hz],
        [-hx, hz],
      ] as P2[]
    ).map(([x, z]) => {
      const [rx, rz] = rotY(x, z, boxYaw);
      return [cx + rx, cz + rz] as P2;
    });
  } else {
    local = [
      [2 * min[0], 2 * min[2]],
      [2 * max[0], 2 * min[2]],
      [2 * max[0], 2 * max[2]],
      [2 * min[0], 2 * max[2]],
    ];
  }
  let poly = local.map(([x, z]) => {
    const [rx, rz] = rotY(x, z, xf.yaw);
    return [rx + 2 * xf.pos[0], rz + 2 * xf.pos[2]] as P2;
  });
  const sa = signedArea(poly);
  if (sa < 0) poly = poly.reverse();
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of poly) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  return {
    poly,
    y0: xf.pos[1] + min[1],
    y1: xf.pos[1] + max[1],
    yaw: (xf.yaw + boxYaw) % 360,
    exact: xf.yaw % 90 === 0 && boxYaw % 90 === 0,
    minX,
    maxX,
    minZ,
    maxZ,
    area: Math.abs(sa),
  };
}

export const angleOf = (x: number, z: number) => (z > 0 ? 0 : x > 0 ? 90 : z < 0 ? 180 : 270);

/** Part definition + transform (+ handles) -> world boxes, sockets, AABB. */
export function partGeom(pid: number, def: PartDef, xf: PartXf, handles?: Readonly<Record<string, number>>): PartGeom {
  const fr = frameOf(def, xf, handles);
  const boxes: WBox[] = [];
  for (const b of def.boxes) {
    const a = toLocal(fr, b.min);
    const c = toLocal(fr, b.max);
    const min: V3 = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.min(a[2], c[2])];
    const max: V3 = [Math.max(a[0], c[0]), Math.max(a[1], c[1]), Math.max(a[2], c[2])];
    for (let k = 0; k < 3; k++) if (max[k]! <= min[k]!) max[k] = min[k]! + 1;
    const by = xf.tilt === 0 ? b.yaw : xf.tilt === 1 ? (360 - b.yaw) % 360 : 0;
    boxes.push(worldBox(min, max, by, xf));
  }
  const sockets: WSocket[] = def.sockets.map((s, ix) => {
    const lp = toLocal(fr, s.pos);
    const [rx, rz] = rotY(lp[0], lp[2], xf.yaw);
    const n = tiltV(xf.tilt, s.normal);
    const localAxis = s.normal[0] !== 0 ? 0 : s.normal[1] !== 0 ? 1 : 2;
    const disabled = def.scaleClass === "FREE" && (s.type === "peg" || s.type === "hole") && xf.scale[localAxis] !== 4;
    return {
      ix,
      type: s.type,
      size: s.size,
      capacity: s.capacity,
      rollStep: s.rollStep,
      pos: [rx + xf.pos[0], lp[1] + xf.pos[1], rz + xf.pos[2]],
      ny: n[1],
      ang: n[1] === 0 ? (angleOf(n[0], n[2]) + xf.yaw) % 360 : 0,
      exact: xf.yaw % 90 === 0,
      disabled,
    };
  });
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (const b of boxes) {
    minX = Math.min(minX, Math.floor(b.minX / 2));
    maxX = Math.max(maxX, Math.ceil(b.maxX / 2));
    minZ = Math.min(minZ, Math.floor(b.minZ / 2));
    maxZ = Math.max(maxZ, Math.ceil(b.maxZ / 2));
    minY = Math.min(minY, b.y0);
    maxY = Math.max(maxY, b.y1);
  }
  return {
    pid,
    boxes,
    sockets,
    grounded: boxes.some((b) => b.y0 <= 0),
    self: def.selfSupported,
    aabb: [minX, minY, minZ, maxX, maxY, maxZ],
    exact: boxes.every((b) => b.exact),
  };
}

/** Socket offset (world position with the part pivot at (0,0,0)). Used by the snap engine. */
export function socketOffset(def: PartDef, xf: PartXf, ix: number, handles?: Readonly<Record<string, number>>): WSocket | undefined {
  return partGeom(0, def, { ...xf, pos: [0, 0, 0] }, handles).sockets[ix];
}

// --- Polygon helpers (derived; floating point only for comparisons) ---

function project(poly: readonly P2[], ax: number, az: number): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const [x, z] of poly) {
    const p = x * ax + z * az;
    if (p < lo) lo = p;
    if (p > hi) hi = p;
  }
  return [lo, hi];
}

function clipHalf(poly: readonly P2[], ax: number, az: number, c: number, ge: boolean): P2[] {
  const out: P2[] = [];
  const sgn = ge ? 1 : -1;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    const dp = (p[0] * ax + p[1] * az - c) * sgn;
    const dq = (q[0] * ax + q[1] * az - c) * sgn;
    if (dp >= 0) out.push(p);
    if (dp >= 0 !== dq >= 0) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/** Intersection of two convex (CCW) polygons (Sutherland-Hodgman). */
export function intersectPoly(a: readonly P2[], b: readonly P2[]): P2[] {
  let out: P2[] = [...a];
  for (let i = 0; i < b.length && out.length > 0; i++) {
    const p = b[i]!;
    const q = b[(i + 1) % b.length]!;
    // Left side (CCW interior): normal = (-(qz-pz), qx-px)
    const ax = -(q[1] - p[1]);
    const az = q[0] - p[0];
    out = clipHalf(out, ax, az, p[0] * ax + p[1] * az, true);
  }
  return out;
}

export function polyArea(p: readonly P2[]): number {
  return p.length < 3 ? 0 : Math.abs(signedArea(p as P2[]));
}

const axesOf = (yaw: number): Array<[number, number]> => [
  [cosQ14(yaw), -sinQ14(yaw)],
  [sinQ14(yaw), cosQ14(yaw)],
];

/** Whether there is a contact edge between two world boxes (docs/15 §3.8.2 T1/T2). The caller passes the lower pid first. */
export function boxContact(a: WBox, b: WBox): boolean {
  const tol2 = a.exact && b.exact ? 0 : 2;
  const oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  if (oy < 0) return false;
  if (a.minX - tol2 > b.maxX || b.minX - tol2 > a.maxX || a.minZ - tol2 > b.maxZ || b.minZ - tol2 > a.maxZ) return false;
  const axes = [...axesOf(a.yaw), ...axesOf(b.yaw)];
  let best = -Infinity;
  let bk = 0;
  for (let k = 0; k < 4; k++) {
    const [ax, az] = axes[k]!;
    const [a0, a1] = project(a.poly, ax, az);
    const [b0, b1] = project(b.poly, ax, az);
    const sep = Math.max(b0 - a1, a0 - b1);
    if (sep > best) {
      best = sep;
      bk = k;
    }
  }
  if (best > tol2 * Q14) return false;
  // T2: at least 1 U of interpenetration in XZ and Y.
  if (oy >= 1 && best <= -2 * Q14) return true;
  if (oy === 0) {
    // Stacked: the Y faces touch exactly; XZ overlap area >= 10% of the smaller face.
    if (best >= 0) return false;
    const inter = polyArea(intersectPoly(a.poly, b.poly));
    return inter > 0 && inter * 10 >= Math.min(a.area, b.area);
  }
  // Side by side: shared length in the strip around the face plane on the most separating axis.
  const [ax, az] = axes[bk]!;
  const X = bk < 2 ? a : b;
  const Y = bk < 2 ? b : a;
  const [x0, x1] = project(X.poly, ax, az);
  const [y0, y1] = project(Y.poly, ax, az);
  const f = y0 - x1 >= x0 - y1 ? x1 : x0;
  const w = tol2 * Q14 + Math.max(0, -best);
  const slab = (p: readonly P2[]) => clipHalf(clipHalf(p, ax, az, f - w, true), ax, az, f + w, false);
  const cx = slab(X.poly);
  const cy = slab(Y.poly);
  if (cx.length === 0 || cy.length === 0) return false;
  const px = -az;
  const pz = ax;
  const [xp0, xp1] = project(cx, px, pz);
  const [yp0, yp1] = project(cy, px, pz);
  const len = Math.min(xp1, yp1) - Math.max(xp0, yp0);
  if (len <= 0) return false;
  const [fx0, fx1] = project(X.poly, px, pz);
  const [fy0, fy1] = project(Y.poly, px, pz);
  const faceX = (fx1 - fx0) * (X.y1 - X.y0);
  const faceY = (fy1 - fy0) * (Y.y1 - Y.y0);
  return len * oy * 10 >= Math.min(faceX, faceY);
}

/** Part-part contact: any box pair. Called in `a.pid < b.pid` order (symmetry). */
export function partContact(a: PartGeom, b: PartGeom): boolean {
  const [ax0, ay0, az0, ax1, ay1, az1] = a.aabb;
  const [bx0, by0, bz0, bx1, by1, bz1] = b.aabb;
  if (ax0 - 1 > bx1 || bx0 - 1 > ax1 || ay0 > by1 || by0 > ay1 || az0 - 1 > bz1 || bz0 - 1 > az1) return false;
  for (const p of a.boxes) for (const q of b.boxes) if (boxContact(p, q)) return true;
  return false;
}

/** Whether two sockets are joined (docs/15 §3.7.3 conditions 1–3; capacity is the caller's job). */
export function socketsMate(table: Readonly<Record<string, readonly string[]>>, a: WSocket | undefined, b: WSocket | undefined): boolean {
  if (!a || !b || a.disabled || b.disabled) return false;
  if (!compatible(table, a.type, b.type)) return false;
  if (a.size !== "any" && b.size !== "any" && a.size !== b.size) return false;
  if (a.ny !== -b.ny) return false;
  if (a.ny === 0 && (a.ang + 180) % 360 !== b.ang) return false;
  const tol = a.exact && b.exact ? 0 : 1;
  return Math.abs(a.pos[0] - b.pos[0]) <= tol && Math.abs(a.pos[1] - b.pos[1]) <= tol && Math.abs(a.pos[2] - b.pos[2]) <= tol;
}

/** Broad phase: 3D grid keys with 16 U cells (AABB expanded by 1 U). */
export function cellsOf(g: PartGeom): number[] {
  const [x0, y0, z0, x1, y1, z1] = g.aabb;
  const out: number[] = [];
  for (let cx = Math.floor((x0 - 1) / 16); cx <= Math.floor((x1 + 1) / 16); cx++) {
    for (let cy = Math.floor((y0 - 1) / 16); cy <= Math.floor((y1 + 1) / 16); cy++) {
      for (let cz = Math.floor((z0 - 1) / 16); cz <= Math.floor((z1 + 1) / 16); cz++) out.push(((cx + 64) * 512 + (cy + 64)) * 512 + (cz + 64));
    }
  }
  return out;
}

/** Whether a D2 point is inside a convex polygon (edges included). */
export function polyContains(poly: readonly P2[], x: number, z: number): boolean {
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    if ((q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]) < 0) return false;
  }
  return true;
}

/** Whether the box is within the size box; otherwise a reason code. */
export function boundsIssue(g: PartGeom, box: readonly [number, number, number]): string | null {
  const [x0, y0, z0, x1, y1, z1] = g.aabb;
  if (y0 < 0) return "IN_TERRAIN";
  if (x0 < 0 || z0 < 0 || x1 > box[0] || y1 > box[1] || z1 > box[2]) return "OUT_OF_BOX";
  return null;
}
