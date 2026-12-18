import { DEG, v3, type Vec3 } from "./math";
import { bounds, dropDegenerate, merge, type Mark, type Mesh } from "./mesh";
import { arcSegs, type Detail } from "./quality";

export type Axis = "x" | "y" | "z";
const AX: Readonly<Record<Axis, 0 | 1 | 2>> = { x: 0, y: 1, z: 2 };

export class DeformError extends Error {}

/** Plane: n . p = offset. `clip` keeps the side below the plane (n . p <= offset). */
export interface ClipPlane {
  readonly normal: Vec3;
  readonly offset: number;
}

/** Axis-aligned box; `keep` defaults to "inside". */
export interface ClipBox {
  readonly min: Vec3;
  readonly max: Vec3;
  readonly keep?: "inside" | "outside";
}

/** A vertex closer to the plane than this counts as on the plane (to avoid sliver triangles). */
const ON_EPS = 1e-5;

function lexLess(P: Float32Array, a: number, b: number): boolean {
  for (let k = 0; k < 3; k++) {
    const x = P[a * 3 + k]!, y = P[b * 3 + k]!;
    if (x !== y) return x < y;
  }
  return a < b;
}

interface Split {
  readonly below: Mesh;
  readonly above: Mesh;
}

/**
 * Splits triangles by a plane. The new vertex on a cut edge is computed in the positional order of the
 * endpoints: neighboring triangles (even without shared vertices) produce bit-identical points, so there are no T-junctions.
 * Winding is preserved; UVs are not interpolated at the cut (taken from the nearer end so the palette cell stays centered).
 */
function splitByPlane(m: Mesh, n: Vec3, offset: number): Split {
  const P = m.positions, N = m.normals, T = m.uvs, I = m.indices;
  const nv = P.length / 3;
  const d = new Float64Array(nv);
  for (let i = 0; i < nv; i++) {
    const v = n[0] * P[i * 3]! + n[1] * P[i * 3 + 1]! + n[2] * P[i * 3 + 2]! - offset;
    d[i] = Math.abs(v) < ON_EPS ? 0 : v;
  }
  const pos: number[] = Array.from(P);
  const nor: number[] = Array.from(N);
  const uv: number[] = Array.from(T);
  const cache = new Map<string, number>();
  const cut = (a: number, b: number): number => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const [i0, i1] = lexLess(P, a, b) ? [a, b] : [b, a];
    const t = d[i0]! / (d[i0]! - d[i1]!);
    const idx = pos.length / 3;
    for (let k = 0; k < 3; k++) pos.push(P[i0 * 3 + k]! + (P[i1 * 3 + k]! - P[i0 * 3 + k]!) * t);
    const nn = v3.normalize([
      N[i0 * 3]! + (N[i1 * 3]! - N[i0 * 3]!) * t,
      N[i0 * 3 + 1]! + (N[i1 * 3 + 1]! - N[i0 * 3 + 1]!) * t,
      N[i0 * 3 + 2]! + (N[i1 * 3 + 2]! - N[i0 * 3 + 2]!) * t,
    ]);
    nor.push(nn[0], nn[1], nn[2]);
    const src = t < 0.5 ? i0 : i1;
    uv.push(T[src * 2]!, T[src * 2 + 1]!);
    cache.set(key, idx);
    return idx;
  };
  const lo: number[] = [];
  const hi: number[] = [];
  const fan = (poly: number[], out: number[]) => {
    for (let k = 1; k < poly.length - 1; k++) out.push(poly[0]!, poly[k]!, poly[k + 1]!);
  };
  for (let t = 0; t < I.length; t += 3) {
    const tri = [I[t]!, I[t + 1]!, I[t + 2]!];
    const da = d[tri[0]!]!, db = d[tri[1]!]!, dc = d[tri[2]!]!;
    // a triangle on the plane is written only to the lower side (so slicing does not produce a duplicate)
    if (da <= 0 && db <= 0 && dc <= 0) {
      lo.push(...tri);
      continue;
    }
    if (da >= 0 && db >= 0 && dc >= 0) {
      hi.push(...tri);
      continue;
    }
    const pl: number[] = [];
    const ph: number[] = [];
    for (let k = 0; k < 3; k++) {
      const u = tri[k]!, w = tri[(k + 1) % 3]!;
      const du = d[u]!, dw = d[w]!;
      if (du <= 0) pl.push(u);
      if (du >= 0) ph.push(u);
      if ((du < 0 && dw > 0) || (du > 0 && dw < 0)) {
        const c = cut(u, w);
        pl.push(c);
        ph.push(c);
      }
    }
    fan(pl, lo);
    fan(ph, hi);
  }
  const base = { positions: new Float32Array(pos), normals: new Float32Array(nor), uvs: new Float32Array(uv), marks: m.marks, bevelMin: m.bevelMin };
  return {
    below: compact({ ...base, indices: new Uint32Array(lo) }),
    above: compact({ ...base, indices: new Uint32Array(hi) }),
  };
}

/** Drops unused vertices and removes degenerate triangles (vertex order is preserved). */
export function compact(m: Mesh): Mesh {
  const I = m.indices;
  const nv = m.positions.length / 3;
  const map = new Int32Array(nv).fill(-1);
  let k = 0;
  for (let i = 0; i < I.length; i++) if (map[I[i]!] === -1) map[I[i]!] = 0;
  for (let i = 0; i < nv; i++) if (map[i] === 0) map[i] = k++;
  if (k === nv) return dropDegenerate(m);
  const positions = new Float32Array(k * 3);
  const normals = new Float32Array(k * 3);
  const uvs = new Float32Array(k * 2);
  for (let i = 0; i < nv; i++) {
    const j = map[i]!;
    if (j < 0) continue;
    positions.set(m.positions.subarray(i * 3, i * 3 + 3), j * 3);
    normals.set(m.normals.subarray(i * 3, i * 3 + 3), j * 3);
    uvs.set(m.uvs.subarray(i * 2, i * 2 + 2), j * 2);
  }
  const indices = new Uint32Array(I.length);
  for (let i = 0; i < I.length; i++) indices[i] = map[I[i]!]!;
  return dropDegenerate({ ...m, positions, normals, uvs, indices });
}

/**
 * Clipping (instead of boolean; docs/48 §3.2). For a plane the `n . p <= offset` side is kept; for a box,
 * the inside or the outside. The cut face is not capped (for invisible faces such as hair inside a hat). Markers are preserved.
 */
export function clip(m: Mesh, target: ClipPlane | ClipBox): Mesh {
  if ("normal" in target) return splitByPlane(m, v3.normalize(target.normal), target.offset / v3.len(target.normal)).below;
  const planes: [Vec3, number][] = [];
  for (let a = 0; a < 3; a++) {
    const e: [number, number, number] = [0, 0, 0];
    e[a] = 1;
    planes.push([e, target.max[a]!]);
    const f: [number, number, number] = [0, 0, 0];
    f[a] = -1;
    planes.push([f, -target.min[a]!]);
  }
  if ((target.keep ?? "inside") === "inside") {
    let cur = m;
    for (const [n, off] of planes) cur = splitByPlane(cur, n, off).below;
    return cur;
  }
  // outside: the region beyond each plane is a separate piece; the remaining inner part is discarded
  const parts: Mesh[] = [];
  let rest = m;
  for (const [n, off] of planes) {
    const s = splitByPlane(rest, n, off);
    parts.push(s.above);
    rest = s.below;
  }
  return compact({ ...merge(...parts), marks: m.marks });
}

/**
 * Slices the mesh with planes perpendicular to an axis (both sides are kept); generates intermediate vertices
 * before bend and twist. Each triangle is split into bands by all planes at once (with successive splits long
 * triangles would multiply exponentially). New vertices are computed on the original edge in positional order: neighboring
 * triangles share bit-identical points, so a closed surface stays closed.
 */
export function slice(m: Mesh, axis: Axis, coords: readonly number[]): Mesh {
  const cuts = [...coords].sort((x, y) => x - y);
  if (cuts.length === 0 || m.indices.length === 0) return m;
  const ax = AX[axis];
  const P = m.positions, N = m.normals, T = m.uvs, I = m.indices;
  const pos: number[] = Array.from(P);
  const nor: number[] = Array.from(N);
  const uv: number[] = Array.from(T);
  const cache = new Map<string, number>();
  const cutVert = (a: number, b: number, k: number): number => {
    const key = a < b ? `${a},${b},${k}` : `${b},${a},${k}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const [i0, i1] = lexLess(P, a, b) ? [a, b] : [b, a];
    const x0 = P[i0 * 3 + ax]!, x1 = P[i1 * 3 + ax]!;
    const t = (cuts[k]! - x0) / (x1 - x0);
    const idx = pos.length / 3;
    for (let q = 0; q < 3; q++) pos.push(P[i0 * 3 + q]! + (P[i1 * 3 + q]! - P[i0 * 3 + q]!) * t);
    pos[idx * 3 + ax] = cuts[k]!;
    const nn = v3.normalize([
      N[i0 * 3]! + (N[i1 * 3]! - N[i0 * 3]!) * t,
      N[i0 * 3 + 1]! + (N[i1 * 3 + 1]! - N[i0 * 3 + 1]!) * t,
      N[i0 * 3 + 2]! + (N[i1 * 3 + 2]! - N[i0 * 3 + 2]!) * t,
    ]);
    nor.push(nn[0], nn[1], nn[2]);
    const src = t < 0.5 ? i0 : i1;
    uv.push(T[src * 2]!, T[src * 2 + 1]!);
    cache.set(key, idx);
    return idx;
  };
  interface PV {
    v: number;
    x: number;
    /** The original edge the cut point lies on; null for an original vertex. */
    on: [number, number] | null;
  }
  const out: number[] = [];
  const fan = (poly: PV[]) => {
    for (let q = 1; q < poly.length - 1; q++) out.push(poly[0]!.v, poly[q]!.v, poly[q + 1]!.v);
  };
  for (let t = 0; t < I.length; t += 3) {
    let poly: PV[] = [I[t]!, I[t + 1]!, I[t + 2]!].map((v) => ({ v, x: P[v * 3 + ax]!, on: null }));
    for (let k = 0; k < cuts.length && poly.length >= 3; k++) {
      const c = cuts[k]!;
      const d = poly.map((q) => (Math.abs(q.x - c) < ON_EPS ? 0 : q.x - c));
      if (d.every((x) => x >= 0)) continue;
      if (d.every((x) => x <= 0)) break;
      const lo: PV[] = [], hi: PV[] = [];
      for (let i = 0; i < poly.length; i++) {
        const j = (i + 1) % poly.length;
        const pi = poly[i]!, pj = poly[j]!;
        if (d[i]! <= 0) lo.push(pi);
        if (d[i]! >= 0) hi.push(pi);
        if ((d[i]! < 0 && d[j]! > 0) || (d[i]! > 0 && d[j]! < 0)) {
          const e: [number, number] = pi.on ?? pj.on ?? [pi.v, pj.v];
          const w: PV = { v: cutVert(e[0], e[1], k), x: c, on: e };
          lo.push(w);
          hi.push(w);
        }
      }
      fan(lo);
      poly = hi;
    }
    if (poly.length >= 3) fan(poly);
  }
  return compact({ positions: new Float32Array(pos), normals: new Float32Array(nor), uvs: new Float32Array(uv), indices: new Uint32Array(out), marks: m.marks, bevelMin: m.bevelMin });
}

/** 3x3 row-major Jacobian matrix. */
type M3 = [number, number, number, number, number, number, number, number, number];

function invTranspose(j: M3): { m: M3; det: number } {
  const [a, b, c, d, e, f, g, h, i] = j;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const D = -(b * i - c * h), E = a * i - c * g, F = -(a * h - b * g);
  const G = b * f - c * e, H = -(a * f - c * d), K = a * e - b * d;
  const det = a * A + b * B + c * C;
  return { m: [A, B, C, D, E, F, G, H, K], det };
}

/**
 * General deformation: position and Jacobian; normals transform by the inverse transpose of the Jacobian (sharp
 * edges are preserved, no re-smoothing). An orientation-reversing mapping (det <= 0) is an error.
 */
export function deform(m: Mesh, fn: (p: Vec3) => { p: Vec3; j: M3 }): Mesh {
  const P = m.positions, N = m.normals;
  const positions = new Float32Array(P.length);
  const normals = new Float32Array(N.length);
  for (let i = 0; i < P.length; i += 3) {
    const r = fn([P[i]!, P[i + 1]!, P[i + 2]!]);
    const { m: it, det } = invTranspose(r.j);
    if (!(det > 1e-12)) throw new DeformError("deform: eşleme yönü çeviriyor ya da katlanıyor");
    positions[i] = r.p[0];
    positions[i + 1] = r.p[1];
    positions[i + 2] = r.p[2];
    const x = N[i]!, y = N[i + 1]!, z = N[i + 2]!;
    const n = v3.normalize([it[0] * x + it[1] * y + it[2] * z, it[3] * x + it[4] * y + it[5] * z, it[6] * x + it[7] * y + it[8] * z]);
    normals[i] = n[0];
    normals[i + 1] = n[1];
    normals[i + 2] = n[2];
  }
  const marks: Mark[] = m.marks.map((k) => {
    const r = fn(k.pos);
    if (!k.normal) return { ...k, pos: r.p };
    const { m: it } = invTranspose(r.j);
    const x = k.normal[0], y = k.normal[1], z = k.normal[2];
    return { ...k, pos: r.p, normal: v3.normalize([it[0] * x + it[1] * y + it[2] * z, it[3] * x + it[4] * y + it[5] * z, it[6] * x + it[7] * y + it[8] * z]) };
  });
  return dropDegenerate({ ...m, positions, normals, marks });
}

function setJ(j: M3, r: number, c: number, v: number): void {
  j[r * 3 + c] = v;
}

const ident = (): M3 => [1, 0, 0, 0, 1, 0, 0, 0, 1];

export interface BendOpts {
  readonly detail?: Detail;
  /** Length axis being bent (default x). */
  readonly axis?: Axis;
  /** Direction the curvature turns toward (default y); a negative angle bends the opposite way. */
  readonly toward?: Axis;
  /** Neutral line on the `toward` axis; defaults to the bounding box center. */
  readonly center?: number;
  /** "center": both ends rotate symmetrically; "start": the smallest end of the axis stays fixed. */
  readonly from?: "center" | "start";
  readonly segments?: number;
}

/**
 * Bend (docs/48 `deform.bend`; the "eğ" ("bend") handle). The length along `axis` is wrapped onto an arc with a total angle of
 * `angleDeg`; length is preserved (radius = length / angle). The mesh is first sliced along the axis.
 */
export function bend(m: Mesh, angleDeg: number, opts: BendOpts = {}): Mesh {
  if (Math.abs(angleDeg) < 1e-9 || m.positions.length === 0) return m;
  const a = AX[opts.axis ?? "x"], b = AX[opts.toward ?? "y"];
  if (a === b) throw new DeformError("bend: eksen ve yön aynı olamaz");
  const bb = bounds(m);
  const a0 = bb.min[a], a1 = bb.max[a];
  const L = a1 - a0;
  if (!(L > 1e-9)) return m;
  const s = Math.sign(angleDeg);
  const theta = Math.abs(angleDeg) * DEG;
  const R = L / theta;
  const b0 = opts.center ?? (bb.min[b] + bb.max[b]) / 2;
  const reach = s > 0 ? bb.max[b] - b0 : b0 - bb.min[b];
  if (!(R - reach > 1e-4)) throw new DeformError(`bend: yarıçap ${R.toFixed(3)} kalınlıktan küçük`);
  const ac = (opts.from ?? "center") === "center" ? (a0 + a1) / 2 : a0;
  const segs = Math.max(1, opts.segments ?? Math.max(2, arcSegs(R, Math.abs(angleDeg), opts.detail ?? 0)));
  const cuts: number[] = [];
  for (let k = 1; k < segs; k++) cuts.push(a0 + (L * k) / segs);
  const axisName = (["x", "y", "z"] as const)[a];
  const sliced = slice(m, axisName, cuts);
  return deform(sliced, (p) => {
    const t = p[a] - ac;
    const phi = t / R;
    const r = R - s * (p[b] - b0);
    const c = Math.cos(phi), sn = Math.sin(phi);
    const q: [number, number, number] = [p[0], p[1], p[2]];
    q[a] = ac + r * sn;
    q[b] = b0 + s * (R - r * c);
    const j = ident();
    setJ(j, a, a, (r / R) * c);
    setJ(j, a, b, -s * sn);
    setJ(j, b, a, (s * r * sn) / R);
    setJ(j, b, b, c);
    return { p: q, j };
  });
}

export interface TwistOpts {
  readonly detail?: Detail;
  /** Twist axis (default y); the base end stays fixed. */
  readonly axis?: Axis;
  readonly segments?: number;
}

/** Twist (docs/48 `deform.twist`): the cross-section rotates around the bounding box center with an angle growing linearly along the axis. */
export function twist(m: Mesh, angleDeg: number, opts: TwistOpts = {}): Mesh {
  if (Math.abs(angleDeg) < 1e-9 || m.positions.length === 0) return m;
  const ax = opts.axis ?? "y";
  const a = AX[ax];
  const u = ((a + 1) % 3) as 0 | 1 | 2, w = ((a + 2) % 3) as 0 | 1 | 2;
  const bb = bounds(m);
  const a0 = bb.min[a];
  const L = bb.max[a] - a0;
  if (!(L > 1e-9)) return m;
  const stepDeg = [20, 40, 90][opts.detail ?? 0]!;
  const segs = Math.max(1, opts.segments ?? Math.ceil(Math.abs(angleDeg) / stepDeg));
  const cuts: number[] = [];
  for (let k = 1; k < segs; k++) cuts.push(a0 + (L * k) / segs);
  const cu = (bb.min[u] + bb.max[u]) / 2, cw = (bb.min[w] + bb.max[w]) / 2;
  const k = (angleDeg * DEG) / L;
  return deform(slice(m, ax, cuts), (p) => {
    const phi = k * (p[a] - a0);
    const c = Math.cos(phi), s = Math.sin(phi);
    const du = p[u] - cu, dw = p[w] - cw;
    const q: [number, number, number] = [p[0], p[1], p[2]];
    q[u] = cu + du * c - dw * s;
    q[w] = cw + du * s + dw * c;
    const j = ident();
    setJ(j, u, u, c);
    setJ(j, u, w, -s);
    setJ(j, u, a, (-du * s - dw * c) * k);
    setJ(j, w, u, s);
    setJ(j, w, w, c);
    setJ(j, w, a, (du * c - dw * s) * k);
    return { p: q, j };
  });
}

/**
 * Taper (docs/48 `deform.taper`; "incelt" ("taper")): the two dimensions perpendicular to the axis scale linearly from 1 at the base end
 * to `ratio` at the top end (around the bounding box center). Being linear, it needs no slicing.
 * If `start` is given, tapering starts at that coordinate on the axis (below it stays as is: the base bevel is not distorted).
 */
export function taper(m: Mesh, ratio: number, axis: Axis = "y", start?: number): Mesh {
  if (!(ratio > 0)) throw new DeformError("taper: oran > 0 olmalı");
  if (Math.abs(ratio - 1) < 1e-12 || m.positions.length === 0) return m;
  const a = AX[axis];
  const u = (a + 1) % 3, w = (a + 2) % 3;
  const bb = bounds(m);
  const a0 = Math.max(bb.min[a], start ?? bb.min[a]);
  const L = bb.max[a] - a0;
  if (!(L > 1e-9)) return m;
  const cu = (bb.min[u]! + bb.max[u]!) / 2, cw = (bb.min[w]! + bb.max[w]!) / 2;
  const dsl = (ratio - 1) / L;
  return deform(m, (p) => {
    const below = p[a] < a0;
    const ds = below ? 0 : dsl;
    const sc = below ? 1 : 1 + ds * (p[a] - a0);
    const du = p[u]! - cu, dw = p[w]! - cw;
    const q: [number, number, number] = [p[0], p[1], p[2]];
    q[u] = cu + du * sc;
    q[w] = cw + dw * sc;
    const j = ident();
    setJ(j, u, u, sc);
    setJ(j, u, a, du * ds);
    setJ(j, w, w, sc);
    setJ(j, w, a, dw * ds);
    return { p: q, j };
  });
}
