import { DEG, v2, v3, type Vec2, type Vec3 } from "./math";
import type { PaletteColor } from "./palette";
import { arcSegs, bevelSegs, type Detail } from "./quality";

/**
 * Profile node: a plain point (corner; with the default roundness), or a detailed node.
 * `r` corner rounding radius (0 = sharp), `n` explicit normal (arc samples), `smooth`
 * smooth normal from the neighbors, `c` band color in effect from this node onward.
 */
export type PNode =
  | Vec2
  | { readonly p: Vec2; readonly r?: number; readonly n?: Vec2; readonly smooth?: boolean; readonly c?: PaletteColor };

export interface PPoint {
  readonly p: Vec2;
  readonly n: Vec2;
  readonly c: PaletteColor | undefined;
}

/** Processed profile: a unit normal at every point (right of the path = outside). */
export interface Profile {
  readonly pts: readonly PPoint[];
  readonly closed: boolean;
  /** Smallest unclamped corner radius (m); Infinity if none. */
  readonly bevelMin: number;
}

interface NodeN {
  p: Vec2;
  r: number;
  n: Vec2 | undefined;
  smooth: boolean;
  c: PaletteColor | undefined;
}

function norm(nodes: readonly PNode[], defaultR: number): NodeN[] {
  return nodes.map((q) => {
    if (Array.isArray(q)) return { p: q as Vec2, r: defaultR, n: undefined, smooth: false, c: undefined };
    const o = q as Exclude<PNode, Vec2>;
    return { p: o.p, r: o.r ?? (o.n || o.smooth ? 0 : defaultR), n: o.n, smooth: o.smooth ?? !!o.n, c: o.c };
  });
}

/**
 * Rounds corners with arcs and assigns a normal to every point. The arc segment count comes from `detail`
 * (recipes do not write segment counts). A sharp corner is duplicated as two points (two normals).
 */
export function makeProfile(
  nodes: readonly PNode[],
  opts: { closed?: boolean; round?: number; detail: Detail },
): Profile {
  const closed = opts.closed ?? false;
  const ns = norm(nodes, opts.round ?? 0);
  // drop consecutive coincident nodes
  const list: NodeN[] = [];
  for (const q of ns) {
    const last = list[list.length - 1];
    if (last && Math.abs(last.p[0] - q.p[0]) < 1e-9 && Math.abs(last.p[1] - q.p[1]) < 1e-9) {
      if (q.c) last.c = q.c;
      continue;
    }
    list.push(q);
  }
  if (closed && list.length > 1) {
    const f = list[0]!, l = list[list.length - 1]!;
    if (Math.abs(f.p[0] - l.p[0]) < 1e-9 && Math.abs(f.p[1] - l.p[1]) < 1e-9) list.pop();
  }
  const N = list.length;
  const out: PPoint[] = [];
  let bevelMin = Infinity;
  let color: PaletteColor | undefined = closed ? [...list].reverse().find((q) => q.c)?.c : undefined;
  const at = (i: number) => list[closed ? (i + N) % N : i]!;
  const filleted = (i: number) => {
    if (!closed && (i <= 0 || i >= N - 1)) return false;
    const q = at(i);
    return q.r > 0 && !q.smooth;
  };

  for (let i = 0; i < N; i++) {
    const q = list[i]!;
    if (q.c) color = q.c;
    const hasPrev = closed || i > 0;
    const hasNext = closed || i < N - 1;
    const prev = hasPrev ? at(i - 1) : undefined;
    const next = hasNext ? at(i + 1) : undefined;
    const dIn = prev ? v2.normalize(v2.sub(q.p, prev.p)) : undefined;
    const dOut = next ? v2.normalize(v2.sub(next.p, q.p)) : undefined;

    if (q.n) {
      out.push({ p: q.p, n: v2.normalize(q.n), c: color });
      continue;
    }
    if (!dIn || !dOut) {
      const d = (dIn ?? dOut)!;
      out.push({ p: q.p, n: v2.right(d), c: color });
      continue;
    }
    if (q.smooth) {
      out.push({ p: q.p, n: v2.right(v2.normalize(v2.add(dIn, dOut))), c: color });
      continue;
    }
    const turn = Math.atan2(v2.cross(dIn, dOut), v2.dot(dIn, dOut));
    const nIn = v2.right(dIn);
    const nOut = v2.right(dOut);
    if (Math.abs(turn) < 1e-6) {
      out.push({ p: q.p, n: nIn, c: color });
      continue;
    }
    const segs = q.r > 0 ? bevelSegs(q.r, opts.detail) : 0;
    if (segs === 0) {
      out.push({ p: q.p, n: nIn, c: color }, { p: q.p, n: nOut, c: color });
      continue;
    }
    // tangent length; if the neighboring edge is shared, half can be used
    const lenIn = v2.len(v2.sub(q.p, prev!.p));
    const lenOut = v2.len(v2.sub(next!.p, q.p));
    const availIn = filleted(i - 1) ? lenIn / 2 : lenIn;
    const availOut = filleted(i + 1) ? lenOut / 2 : lenOut;
    const tanHalf = Math.tan(Math.abs(turn) / 2);
    let d = q.r * tanHalf;
    let r = q.r;
    const dMax = Math.min(availIn, availOut);
    if (d > dMax + 1e-12) {
      d = dMax;
      r = d / tanHalf;
    } else {
      bevelMin = Math.min(bevelMin, q.r);
    }
    const S = v2.sub(q.p, v2.scale(dIn, d));
    const left = turn > 0;
    const C = left ? v2.sub(S, v2.scale(nIn, r)) : v2.add(S, v2.scale(nIn, r));
    for (let k = 0; k <= segs; k++) {
      const n = v2.rotate(nIn, (turn * k) / segs);
      const p = left ? v2.add(C, v2.scale(n, r)) : v2.sub(C, v2.scale(n, r));
      out.push({ p, n, c: color });
    }
  }
  return { pts: out, closed, bevelMin };
}

/**
 * Arc samples (nodes with explicit normals). a0 -> a1 degrees; increasing angle is CCW.
 * The normal is the right of the path: outward on a CCW arc, inward (toward the center) on a CW arc.
 */
export function arcNodes(
  center: Vec2,
  radius: number,
  a0Deg: number,
  a1Deg: number,
  detail: Detail,
  opts: { segs?: number; c?: PaletteColor } = {},
): PNode[] {
  const segs = opts.segs ?? arcSegs(radius, a1Deg - a0Deg, detail);
  const ccw = a1Deg > a0Deg;
  const out: PNode[] = [];
  for (let k = 0; k <= segs; k++) {
    const a = (a0Deg + ((a1Deg - a0Deg) * k) / segs) * DEG;
    const dir: Vec2 = [Math.cos(a), Math.sin(a)];
    const node: { p: Vec2; n: Vec2; c?: PaletteColor } = {
      p: [center[0] + dir[0] * radius, center[1] + dir[1] * radius],
      n: ccw ? dir : [-dir[0], -dir[1]],
    };
    if (k === 0 && opts.c) node.c = opts.c;
    out.push(node);
  }
  return out;
}

/**
 * Arc for an extrusion perimeter: interior points smooth (normal from neighbors), ends are corner nodes
 * (beveled by the perimeter rounding; no hard transition to a straight edge). `ends: "none"` skips the ends.
 */
export function arcPath(
  center: Vec2,
  radius: number,
  a0Deg: number,
  a1Deg: number,
  detail: Detail,
  opts: { segs?: number; ends?: "corner" | "none" } = {},
): PNode[] {
  const segs = Math.max(1, opts.segs ?? arcSegs(radius, a1Deg - a0Deg, detail));
  const out: PNode[] = [];
  for (let k = 0; k <= segs; k++) {
    const a = (a0Deg + ((a1Deg - a0Deg) * k) / segs) * DEG;
    const p: Vec2 = [center[0] + Math.cos(a) * radius, center[1] + Math.sin(a) * radius];
    const end = k === 0 || k === segs;
    if (end) {
      if ((opts.ends ?? "corner") === "corner") out.push(p);
    } else out.push({ p, smooth: true });
  }
  return out;
}

/** Rectangle perimeter with sides w x h and corners to be rounded (CCW, centered). */
export function rectOutline(w: number, h: number): Vec2[] {
  return [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ];
}

/** Regular polygon (CCW). */
export function ngonOutline(n: number, r: number, startDeg = 90): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (startDeg + (360 * i) / n) * DEG;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

export function polygonArea(pts: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!, q = pts[(i + 1) % pts.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Ear-clipping triangulation (simple polygon). Indices refer to the input array. */
export function triangulate(pts: readonly Vec2[]): [number, number, number][] {
  const n0 = pts.length;
  if (n0 < 3) return [];
  let idx = Array.from({ length: n0 }, (_, i) => i);
  if (polygonArea(pts) < 0) idx = idx.reverse();
  // drop collinear and coincident points
  const clean = (list: number[]) => {
    let changed = true;
    while (changed && list.length > 3) {
      changed = false;
      for (let i = 0; i < list.length; i++) {
        const a = pts[list[(i - 1 + list.length) % list.length]!]!;
        const b = pts[list[i]!]!;
        const c = pts[list[(i + 1) % list.length]!]!;
        if (Math.abs(v2.cross(v2.sub(b, a), v2.sub(c, b))) < 1e-14) {
          list.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    return list;
  };
  idx = clean(idx);
  const tris: [number, number, number][] = [];
  const inside = (p: Vec2, a: Vec2, b: Vec2, c: Vec2) => {
    const d1 = v2.cross(v2.sub(b, a), v2.sub(p, a));
    const d2 = v2.cross(v2.sub(c, b), v2.sub(p, b));
    const d3 = v2.cross(v2.sub(a, c), v2.sub(p, c));
    return d1 >= -1e-12 && d2 >= -1e-12 && d3 >= -1e-12;
  };
  let guard = 0;
  while (idx.length > 3 && guard++ < 10000) {
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i - 1 + idx.length) % idx.length]!;
      const ib = idx[i]!;
      const ic = idx[(i + 1) % idx.length]!;
      const a = pts[ia]!, b = pts[ib]!, c = pts[ic]!;
      if (v2.cross(v2.sub(b, a), v2.sub(c, b)) <= 1e-14) continue;
      let ok = true;
      for (const j of idx) {
        if (j === ia || j === ib || j === ic) continue;
        const p = pts[j]!;
        if ((p[0] === a[0] && p[1] === a[1]) || (p[0] === b[0] && p[1] === b[1]) || (p[0] === c[0] && p[1] === c[1])) continue;
        if (inside(p, a, b, c)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      tris.push([ia, ib, ic]);
      idx.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (idx.length === 3) tris.push([idx[0]!, idx[1]!, idx[2]!]);
  else if (idx.length > 3) for (let i = 1; i < idx.length - 1; i++) tris.push([idx[0]!, idx[i]!, idx[i + 1]!]);
  return tris;
}

/**
 * Triangulation of a polygon with holes: each hole is bridged from its rightmost vertex to a visible outer vertex,
 * turning it into a single simple polygon, then ear clipping runs. The outer perimeter and holes can be in any orientation.
 * Indices refer to the combined array: [outer..., hole0..., hole1...].
 */
export function triangulateHoles(outer: readonly Vec2[], holes: readonly (readonly Vec2[])[]): [number, number, number][] {
  if (holes.length === 0) return triangulate(outer);
  const all: Vec2[] = [...outer];
  let poly = outer.map((_, i) => i);
  if (polygonArea(outer) < 0) poly.reverse();
  const lists = holes.map((h) => {
    const base = all.length;
    all.push(...h);
    const idx = h.map((_, i) => base + i);
    if (polygonArea(h) > 0) idx.reverse();
    return idx;
  });
  const maxX = (l: number[]) => Math.max(...l.map((i) => all[i]![0]));
  lists.sort((a, b) => maxX(b) - maxX(a));
  for (const hole of lists) {
    let mi = 0;
    for (let i = 1; i < hole.length; i++) {
      const p = all[hole[i]!]!, q = all[hole[mi]!]!;
      if (p[0] > q[0] || (p[0] === q[0] && p[1] < q[1])) mi = i;
    }
    const M = all[hole[mi]!]!;
    let best = Infinity, bi = -1;
    for (let e = 0; e < poly.length; e++) {
      const p = all[poly[e]!]!, q = all[poly[(e + 1) % poly.length]!]!;
      if (p[1] > M[1] === q[1] > M[1]) continue;
      const x = p[0] + ((M[1] - p[1]) * (q[0] - p[0])) / (q[1] - p[1]);
      if (x >= M[0] - 1e-12 && x < best) {
        best = x;
        bi = e;
      }
    }
    let ci: number;
    if (bi < 0) {
      // if the ray hits nothing, the nearest vertex
      ci = 0;
      for (let i = 1; i < poly.length; i++) if (v2.len(v2.sub(all[poly[i]!]!, M)) < v2.len(v2.sub(all[poly[ci]!]!, M))) ci = i;
    } else {
      const ea = bi, eb = (bi + 1) % poly.length;
      ci = all[poly[ea]!]![0] > all[poly[eb]!]![0] ? ea : eb;
      const I: Vec2 = [best, M[1]];
      const C = all[poly[ci]!]!;
      const inTri = (p: Vec2) => {
        const d1 = v2.cross(v2.sub(I, M), v2.sub(p, M));
        const d2 = v2.cross(v2.sub(C, I), v2.sub(p, I));
        const d3 = v2.cross(v2.sub(M, C), v2.sub(p, C));
        return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0);
      };
      let bestAng = Infinity;
      for (let i = 0; i < poly.length; i++) {
        if (i === ci) continue;
        const p = all[poly[i]!]!;
        if (p[0] <= M[0] || !inTri(p)) continue;
        const ang = Math.atan2(Math.abs(p[1] - M[1]), p[0] - M[0]);
        if (ang < bestAng - 1e-12) {
          bestAng = ang;
          ci = i;
        }
      }
    }
    const ring = [...hole.slice(mi), ...hole.slice(0, mi), hole[mi]!];
    poly = [...poly.slice(0, ci + 1), ...ring, poly[ci]!, ...poly.slice(ci + 1)];
  }
  const pts = poly.map((i) => all[i]!);
  return triangulate(pts).map(([a, b, c]) => [poly[a]!, poly[b]!, poly[c]!]);
}

/** 3D path helpers. */
export const path = {
  line(a: Vec3, b: Vec3, n = 1): Vec3[] {
    const out: Vec3[] = [];
    for (let i = 0; i <= n; i++) out.push(v3.lerp(a, b, i / n));
    return out;
  },
  /** Arc in the `plane` plane: xy (z constant), xz (y constant), yz. Angles in degrees. */
  arc(center: Vec3, radius: number, a0Deg: number, a1Deg: number, segs: number, plane: "xy" | "xz" | "yz" = "xy"): Vec3[] {
    const out: Vec3[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = (a0Deg + ((a1Deg - a0Deg) * i) / segs) * DEG;
      const c = Math.cos(a) * radius, s = Math.sin(a) * radius;
      out.push(
        plane === "xy"
          ? [center[0] + c, center[1] + s, center[2]]
          : plane === "xz"
            ? [center[0] + c, center[1], center[2] + s]
            : [center[0], center[1] + c, center[2] + s],
      );
    }
    return out;
  },
  /** Cubic Bezier. */
  bezier(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, segs: number): Vec3[] {
    const out: Vec3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, u = 1 - t;
      const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
      out.push([
        p0[0] * w0 + p1[0] * w1 + p2[0] * w2 + p3[0] * w3,
        p0[1] * w0 + p1[1] * w1 + p2[1] * w2 + p3[1] * w3,
        p0[2] * w0 + p1[2] * w1 + p2[2] * w2 + p3[2] * w3,
      ]);
    }
    return out;
  },
};
