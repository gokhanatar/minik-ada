import { DEG, v2, v3, type Vec2, type Vec3 } from "./math";
import { gridSurface, MeshBuilder, type Mesh } from "./mesh";
import type { PaletteColor } from "./palette";
import { arcNodes, makeProfile, polygonArea, triangulate, triangulateHoles, type PNode, type Profile } from "./profile";
import { arcSegs, BEVEL_MIN, bevelSegs, circleSegs, familyBevel, type Detail } from "./quality";

export interface Q {
  readonly detail?: Detail;
}

function det(q: Q | undefined): Detail {
  return q?.detail ?? 0;
}

export class GeoError extends Error {}

function requireBevel(r: number, what: string): void {
  if (!(r >= BEVEL_MIN - 1e-9)) throw new GeoError(`${what}: pah yarıçapı ${r} < BEVEL_MIN ${BEVEL_MIN}`);
}

function requirePositive(xs: readonly number[], what: string): void {
  for (const x of xs) if (!(x > 0) || !Number.isFinite(x)) throw new GeoError(`${what}: geçersiz ölçü ${x}`);
}

/**
 * Beveled box (centered at the origin). Every edge is rounded with an arc of radius `radius`; if the radius
 * exceeds the shortest half edge, that axis becomes fully round. Faces, edge strips and corner
 * octants are separate patches; normals are analytic (smooth lighting, no hard edges).
 */
export function roundedBox(size: Vec3, radius?: number, q?: Q): Mesh {
  requirePositive(size, "roundedBox");
  const [hx, hy, hz] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const req = radius ?? familyBevel(Math.min(size[0], size[1], size[2]));
  requireBevel(req, "roundedBox");
  const r = Math.min(req, hx, hy, hz);
  const n = bevelSegs(r, det(q));
  const b = new MeshBuilder();
  // clamped radius = fully round axis; excluded from the bevel check
  if (r >= req - 1e-12) b.bevelMin = req;
  if (n === 0) {
    // coarse proxy: plain box
    const faces: [Vec3, Vec3, Vec3][] = [
      [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
      [[-1, 0, 0], [0, 1, 0], [0, 0, 1]],
      [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
      [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
      [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
      [[0, 0, -1], [1, 0, 0], [0, 1, 0]],
    ];
    const h: Vec3 = [hx, hy, hz];
    for (const [nn, u, w] of faces) {
      const c = v3.mul3(nn, h);
      const uu = v3.mul3(u, h);
      const ww = v3.mul3(w, h);
      const vs = [
        v3.sub(v3.sub(c, uu), ww),
        v3.sub(v3.add(c, uu), ww),
        v3.add(v3.add(c, uu), ww),
        v3.add(v3.sub(c, uu), ww),
      ].map((p) => b.vertex(p, nn));
      b.quad(vs[0]!, vs[1]!, vs[2]!, vs[3]!);
    }
    return b.build();
  }
  const inner: Vec3 = [hx - r, hy - r, hz - r];
  const arc: number[] = [];
  for (let k = 0; k <= n; k++) arc.push(Math.sin((Math.PI * k) / (2 * n)));
  const dir = (x: number, y: number, z: number): Vec3 => v3.normalize([x, y, z]);
  const pt = (c: Vec3, d: Vec3): Vec3 => [c[0] + r * d[0], c[1] + r * d[1], c[2] + r * d[2]];
  const signs = [-1, 1];

  // 6 flat faces
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, w = (ax + 2) % 3;
    if (inner[u]! <= 1e-12 || inner[w]! <= 1e-12) continue;
    for (const s of signs) {
      const d: number[] = [0, 0, 0];
      d[ax] = s;
      const dv = dir(d[0]!, d[1]!, d[2]!);
      const corner = (su: number, sw: number) => {
        const c: number[] = [0, 0, 0];
        c[ax] = s * inner[ax]!;
        c[u] = su * inner[u]!;
        c[w] = sw * inner[w]!;
        return b.vertex(pt(c as unknown as Vec3, dv), dv);
      };
      b.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1));
    }
  }
  // 12 edge strips (extending along axis `ax`; arc from u to w)
  for (let ax = 0; ax < 3; ax++) {
    if (inner[ax]! <= 1e-12) continue;
    const u = (ax + 1) % 3, w = (ax + 2) % 3;
    for (const su of signs) {
      for (const sw of signs) {
        const rowA: number[] = [];
        const rowB: number[] = [];
        for (let k = 0; k <= n; k++) {
          const d: number[] = [0, 0, 0];
          d[u] = su * arc[n - k]!;
          d[w] = sw * arc[k]!;
          const dv = dir(d[0]!, d[1]!, d[2]!);
          for (const [sa, row] of [[-1, rowA], [1, rowB]] as const) {
            const c: number[] = [0, 0, 0];
            c[ax] = sa * inner[ax]!;
            c[u] = su * inner[u]!;
            c[w] = sw * inner[w]!;
            row.push(b.vertex(pt(c as unknown as Vec3, dv), dv));
          }
        }
        for (let k = 0; k < n; k++) b.quad(rowA[k]!, rowA[k + 1]!, rowB[k + 1]!, rowB[k]!);
      }
    }
  }
  // 8 corner octants (triangle grid, n^2 triangles)
  for (const sx of signs) {
    for (const sy of signs) {
      for (const sz of signs) {
        const c: Vec3 = [sx * inner[0], sy * inner[1], sz * inner[2]];
        const id = new Map<number, number>();
        const vtx = (a: number, bb: number) => {
          const key = a * (n + 1) + bb;
          let v = id.get(key);
          if (v === undefined) {
            const cc = n - a - bb;
            const dv = dir(sx * arc[a]!, sy * arc[bb]!, sz * arc[cc]!);
            v = b.vertex(pt(c, dv), dv);
            id.set(key, v);
          }
          return v;
        };
        for (let a = 0; a < n; a++) {
          for (let bb = 0; bb < n - a; bb++) {
            b.tri(vtx(a, bb), vtx(a + 1, bb), vtx(a, bb + 1));
            if (bb < n - a - 1) b.tri(vtx(a + 1, bb), vtx(a + 1, bb + 1), vtx(a, bb + 1));
          }
        }
      }
    }
  }
  return b.build();
}

export interface LatheOpts extends Q {
  /** Circumferential segments; if not given, chosen from the largest radius by `detail`. */
  readonly segments?: number;
  readonly arcDeg?: number;
  readonly startDeg?: number;
  /** Alternating color for angular segments (in bands without a band color). */
  readonly sectors?: { readonly count: number; readonly colors: readonly PaletteColor[] };
  /** On a partial revolution (arcDeg < 360) cap the end sections with flat caps (docs/48 `capStart/capEnd`). */
  readonly caps?: boolean;
}

/** Lathe: the (x = radius, y = height) profile revolves around the Y axis. */
export function latheProfile(prof: Profile, opts: LatheOpts = {}): Mesh {
  const pts = prof.pts;
  const maxR = pts.reduce((m, q) => Math.max(m, q.p[0]), 0);
  let segs = opts.segments ?? circleSegs(maxR, det(opts));
  const arcDeg = opts.arcDeg ?? 360;
  const full = arcDeg >= 360;
  if (opts.sectors) {
    const k = opts.sectors.count;
    segs = Math.max(k, Math.ceil(segs / k) * k);
  }
  const start = (opts.startDeg ?? 0) * DEG;
  const cols = full ? segs : segs + 1;
  const b = new MeshBuilder();
  b.bevelMin = prof.bevelMin;
  const angle = (c: number) => start + (arcDeg * DEG * c) / segs;
  const at = (r: number, c: number) => {
    const q = pts[r]!;
    const a = angle(c);
    const ca = Math.cos(a), sa = Math.sin(a);
    const x = Math.max(0, q.p[0]);
    return { p: [x * ca, q.p[1], -x * sa] as Vec3, n: v3.normalize([q.n[0] * ca, q.n[1], -q.n[0] * sa]) };
  };
  const anyColor = pts.some((q) => q.c) || !!opts.sectors;
  if (anyColor) {
    const sec = opts.sectors;
    gridSurface(b, pts.length, cols, at, {
      wrapCols: full,
      cellColor: (r, c) => pts[r]!.c ?? (sec ? sec.colors[Math.floor((c * sec.count) / segs) % sec.colors.length] : undefined),
    });
  } else {
    gridSurface(b, pts.length, cols, at, { wrapCols: full });
  }
  if (!full && opts.caps) {
    // on a partial revolution both end planes are capped with the profile polygon (closing through the axis)
    const poly: Vec2[] = pts.map((q) => [Math.max(0, q.p[0]), q.p[1]]);
    const tris = triangulate(poly);
    const capColor = pts.find((q) => q.c)?.c;
    for (const [c, sgn] of [[0, -1], [segs, 1]] as const) {
      const a = angle(c);
      const ca = Math.cos(a), sa = Math.sin(a);
      const n: Vec3 = [-sa * sgn, 0, -ca * sgn];
      const ids = poly.map((p) => b.vertex([p[0] * ca, p[1], -p[0] * sa], n, capColor));
      for (const [i, j, k] of tris) b.tri(ids[i]!, ids[j]!, ids[k]!);
    }
  }
  return b.build();
}

export function lathe(nodes: readonly PNode[], opts: LatheOpts & { round?: number } = {}): Mesh {
  const po: { detail: Detail; round?: number } = { detail: det(opts) };
  if (opts.round !== undefined) po.round = opts.round;
  return latheProfile(makeProfile(nodes, po), opts);
}

/**
 * Cylinder / cone / truncated cone (centered at the origin, Y axis). Base and top edges are beveled.
 * rTop = 0 gives a cone.
 */
export function cylinder(rTop: number, rBottom: number, height: number, bevel?: number, q?: Q): Mesh {
  requirePositive([rBottom, height], "cylinder");
  if (rTop < 0) throw new GeoError("cylinder: rTop < 0");
  const bv = bevel ?? familyBevel(Math.min(2 * Math.max(rTop, rBottom), height));
  requireBevel(bv, "cylinder");
  const h = height / 2;
  const nodes: PNode[] = [[0, -h], { p: [rBottom, -h], r: bv }];
  if (rTop > 0) nodes.push({ p: [rTop, h], r: bv }, [0, h]);
  else nodes.push([0, h]);
  const prof = makeProfile(nodes, { detail: det(q) });
  return latheProfile(prof, { detail: det(q), segments: circleSegs(Math.max(rTop, rBottom), det(q)) });
}

export function sphere(radius: number, q?: Q): Mesh {
  requirePositive([radius], "sphere");
  const d = det(q);
  const segs = circleSegs(radius, d);
  const nodes = arcNodes([0, 0], radius, -90, 90, d, { segs: Math.max(2, Math.floor(segs / 2)) });
  return latheProfile(makeProfile(nodes, { detail: d }), { detail: d, segments: segs });
}

/** Capsule: total height `height` (>= 2r), centered at the origin. */
export function capsule(radius: number, height: number, q?: Q): Mesh {
  requirePositive([radius, height], "capsule");
  const d = det(q);
  const h = Math.max(height / 2, radius);
  const segs = circleSegs(radius, d);
  const half = Math.max(1, Math.round(segs / 4));
  const nodes: PNode[] = [
    ...arcNodes([0, -h + radius], radius, -90, 0, d, { segs: half }),
    ...arcNodes([0, h - radius], radius, 0, 90, d, { segs: half }),
  ];
  return latheProfile(makeProfile(nodes, { detail: d }), { detail: d, segments: segs });
}

function spow(x: number, e: number): number {
  return Math.sign(x) * Math.pow(Math.abs(x), e);
}

/** Superellipsoid: e1 latitude, e2 longitude exponents (1 = ellipsoid, < 1 boxy, > 1 pointy). */
export function superellipsoid(radii: Vec3, e1: number, e2: number, q?: Q): Mesh {
  requirePositive([...radii, e1, e2], "superellipsoid");
  const d = det(q);
  const maxR = Math.max(radii[0], radii[1], radii[2]);
  const cols = circleSegs(maxR, d);
  const rows = Math.max(2, Math.floor(cols / 2)) + 1;
  const b = new MeshBuilder();
  gridSurface(
    b,
    rows,
    cols,
    (r, c) => {
      const th = -Math.PI / 2 + (Math.PI * r) / (rows - 1);
      const ph = (2 * Math.PI * c) / cols;
      const ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(ph), sp = Math.sin(ph);
      const p: Vec3 = [radii[0] * spow(ct, e1) * spow(cp, e2), radii[1] * spow(st, e1), -radii[2] * spow(ct, e1) * spow(sp, e2)];
      let n: Vec3 = [spow(ct, 2 - e1) * spow(cp, 2 - e2) / radii[0], spow(st, 2 - e1) / radii[1], -spow(ct, 2 - e1) * spow(sp, 2 - e2) / radii[2]];
      if (v3.dot(n, n) < 1e-20) n = [0, Math.sign(st) || 1, 0];
      if (r === 0) n = [0, -1, 0];
      if (r === rows - 1) n = [0, 1, 0];
      return { p, n: v3.normalize(n) };
    },
    { wrapCols: true },
  );
  return b.build();
}

/** Torus in the XZ plane (around the Y axis). On a partial arc the ends are closed with flat caps. */
export function torus(R: number, r: number, arcDeg = 360, q?: Q): Mesh {
  requirePositive([R, r], "torus");
  const d = det(q);
  const full = arcDeg >= 360;
  const major = Math.max(3, Math.round((circleSegs(R, d) * Math.min(360, arcDeg)) / 360));
  const minor = Math.max(4, circleSegs(r, d));
  const b = new MeshBuilder();
  const pos = (u: number, v: number): Vec3 => [(R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), -(R + r * Math.cos(v)) * Math.sin(u)];
  gridSurface(
    b,
    full ? major + 1 : major + 1,
    minor,
    (i, j) => {
      const u = (Math.min(360, arcDeg) * DEG * (full ? i % major : i)) / major;
      const v = (2 * Math.PI * j) / minor;
      return { p: pos(u, v), n: v3.normalize([Math.cos(v) * Math.cos(u), Math.sin(v), -Math.cos(v) * Math.sin(u)]) };
    },
    { wrapCols: true },
  );
  if (!full) {
    for (const [u, sgn] of [[0, -1], [arcDeg * DEG, 1]] as const) {
      const t: Vec3 = [-Math.sin(u) * sgn, 0, -Math.cos(u) * sgn];
      const center = b.vertex([R * Math.cos(u), 0, -R * Math.sin(u)], t);
      const ring: number[] = [];
      for (let j = 0; j < minor; j++) ring.push(b.vertex(pos(u, (2 * Math.PI * j) / minor), t));
      for (let j = 0; j < minor; j++) b.tri(center, ring[j]!, ring[(j + 1) % minor]!);
    }
  }
  return b.build();
}

export interface SweepOpts extends Q {
  readonly caps?: boolean;
  /** Cross-section scale per path point. */
  readonly scale?: readonly number[];
  readonly up?: Vec3;
  readonly round?: number;
}

/**
 * Sweep: a closed 2D cross-section (CCW; x = right, y = up) along a 3D path, with rotation-minimizing
 * frames (double reflection). Flat caps.
 */
export function sweep(section: readonly PNode[], pathPts: readonly Vec3[], opts: SweepOpts = {}): Mesh {
  if (pathPts.length < 2) throw new GeoError("sweep: yol en az 2 nokta");
  const po: { detail: Detail; closed: boolean; round?: number } = { detail: det(opts), closed: true };
  if (opts.round !== undefined) po.round = opts.round;
  const prof = makeProfile(section, po);
  const P = pathPts;
  const T: Vec3[] = P.map((_, i) => {
    const a = P[Math.max(0, i - 1)]!, c = P[Math.min(P.length - 1, i + 1)]!;
    return v3.normalize(v3.sub(c, a));
  });
  const up = opts.up ?? [0, 1, 0];
  let r0 = v3.cross(T[0]!, up);
  if (v3.len(r0) < 1e-6) r0 = v3.cross(T[0]!, [1, 0, 0]);
  const Rs: Vec3[] = [v3.normalize(r0)];
  for (let i = 1; i < P.length; i++) {
    const v1 = v3.sub(P[i]!, P[i - 1]!);
    const c1 = v3.dot(v1, v1);
    const rp = Rs[i - 1]!, tp = T[i - 1]!;
    if (c1 < 1e-20) {
      Rs.push(rp);
      continue;
    }
    const rL = v3.sub(rp, v3.scale(v1, (2 / c1) * v3.dot(v1, rp)));
    const tL = v3.sub(tp, v3.scale(v1, (2 / c1) * v3.dot(v1, tp)));
    const v2_ = v3.sub(T[i]!, tL);
    const c2 = v3.dot(v2_, v2_);
    Rs.push(v3.normalize(c2 < 1e-20 ? rL : v3.sub(rL, v3.scale(v2_, (2 / c2) * v3.dot(v2_, rL)))));
  }
  const Us = Rs.map((rr, i) => v3.normalize(v3.cross(rr, T[i]!)));
  const b = new MeshBuilder();
  b.bevelMin = prof.bevelMin;
  const S = prof.pts;
  const place = (i: number, sp: Vec2): Vec3 => {
    const s = opts.scale?.[i] ?? 1;
    return v3.add(P[i]!, v3.add(v3.scale(Rs[i]!, sp[0] * s), v3.scale(Us[i]!, sp[1] * s)));
  };
  gridSurface(
    b,
    P.length,
    S.length,
    (i, j) => {
      const q = S[j]!;
      return { p: place(i, q.p), n: v3.normalize(v3.add(v3.scale(Rs[i]!, q.n[0]), v3.scale(Us[i]!, q.n[1]))) };
    },
    { wrapCols: true },
  );
  if (opts.caps ?? true) {
    const poly = S.map((q) => q.p);
    const tris = triangulate(poly);
    for (const [i, sgn] of [[0, -1], [P.length - 1, 1]] as const) {
      const n = v3.scale(T[i]!, sgn);
      const ids = poly.map((sp) => b.vertex(place(i, sp), n));
      for (const [a, bb, c] of tris) b.tri(ids[a]!, ids[bb]!, ids[c]!);
    }
  }
  return b.build();
}

export interface ExtrudeOpts extends Q {
  readonly bevel?: number;
  /** Perimeter corner radius (kept larger than the bevel). */
  readonly round?: number;
  /** Inner hole perimeters (window, door opening); their edges are beveled too. Direction does not matter. */
  readonly holes?: readonly (readonly PNode[])[];
}

/** A hole perimeter must be clockwise (right side = normal facing the hole); flipped if needed. */
function holeProfile(nodes: readonly PNode[], opts: { detail: Detail; round: number }): Profile {
  const p = makeProfile(nodes, { closed: true, ...opts });
  if (polygonArea(p.pts.map((q) => q.p)) < 0) return p;
  if (nodes.some((q) => !Array.isArray(q) && (q as { n?: Vec2 }).n)) throw new GeoError("extrude: açık normalli delik saat yönünde verilmeli");
  return makeProfile([...nodes].reverse(), { closed: true, ...opts });
}

/**
 * Beveled extrusion: a closed perimeter (CCW) in the XY plane along Z, centered in depth.
 * Front/back edges join the side face with a bevel arc; perimeter corners are rounded too.
 * With `holes` a perforated plate (wall with windows) is produced as one piece.
 */
export function extrude(outline: readonly PNode[], depth: number, opts: ExtrudeOpts = {}): Mesh {
  requirePositive([depth], "extrude");
  const d = det(opts);
  const req = opts.bevel ?? BEVEL_MIN;
  requireBevel(req, "extrude");
  const h = depth / 2;
  const bv = Math.min(req, h);
  const round = Math.max(opts.round ?? req * 1.5, bv * 1.25);
  const prof = makeProfile(outline, { closed: true, detail: d, round });
  const holes = (opts.holes ?? []).map((hn) => holeProfile(hn, { detail: d, round }));
  const m = bevelSegs(bv, d);
  const b = new MeshBuilder();
  b.bevelMin = Math.min(prof.bevelMin, ...holes.map((q) => q.bevelMin), bv >= req - 1e-12 && bv < h - 1e-12 ? req : Infinity);
  // depth profile: (outward offset, z, side normal share, z normal share)
  const rows: [number, number, number, number][] = [];
  if (m === 0) {
    rows.push([0, h, 1, 0], [0, -h, 1, 0]);
  } else {
    for (let k = 0; k <= m; k++) {
      const a = (Math.PI / 2) * (k / m);
      rows.push([-bv * (1 - Math.sin(a)), h - bv + bv * Math.cos(a), Math.sin(a), Math.cos(a)]);
    }
    for (let k = 0; k <= m; k++) {
      const a = Math.PI / 2 + (Math.PI / 2) * (k / m);
      rows.push([-bv * (1 - Math.sin(a)), -(h - bv) + bv * Math.cos(a), Math.sin(a), Math.cos(a)]);
    }
  }
  const inset = m === 0 ? 0 : -bv;
  const polys: Vec2[][] = [];
  for (const contour of [prof, ...holes]) {
    const O = contour.pts;
    gridSurface(
      b,
      rows.length,
      O.length,
      (r, c) => {
        const [o, z, s, cz] = rows[r]!;
        const q = O[c]!;
        return { p: [q.p[0] + q.n[0] * o, q.p[1] + q.n[1] * o, z], n: v3.normalize([q.n[0] * s, q.n[1] * s, cz]) };
      },
      { wrapCols: true },
    );
    polys.push(O.map((q) => [q.p[0] + q.n[0] * inset, q.p[1] + q.n[1] * inset]));
  }
  const flat = polys.flat();
  const tris = polys.length === 1 ? triangulate(flat) : triangulateHoles(polys[0]!, polys.slice(1));
  for (const z of [h, -h]) {
    const n: Vec3 = [0, 0, Math.sign(z)];
    const ids = flat.map((p) => b.vertex([p[0], p[1], z], n));
    for (const [a, bb, c] of tris) b.tri(ids[a]!, ids[bb]!, ids[c]!);
  }
  return b.build();
}

export interface WedgeOpts extends Q {
  readonly bevel?: number;
  readonly round?: number;
  /** Height of the vertical lip at a sloped end (m); a plump finish instead of a sharp tip, and a full bounding box. */
  readonly tip?: number;
  /** Width of the flat on the top ridge (m). */
  readonly ridge?: number;
}

/**
 * Wedge (docs/48 §3.2): base w x d, height h; the ridge on the x axis at position `apex`
 * (0 = vertical face at the -x end, 0.5 = middle, 1 = at the +x end). Base y = 0, x/z centered.
 * Sloped ends finish with a small vertical lip and the ridge with a short flat: corners stay at wide angles,
 * and bevel arcs do not eat into the bounding box (it sits exactly on the grid).
 */
export function wedge(size: Vec3, apex = 0, opts: WedgeOpts = {}): Mesh {
  requirePositive(size, "wedge");
  const [w, h, dpt] = size;
  const ap = Math.min(1, Math.max(0, apex));
  // the lip is long enough to carry two corner roundings (an arc clamped on a short edge produces sliver triangles)
  const bevel = opts.bevel ?? BEVEL_MIN;
  const roundEff = Math.max(opts.round ?? bevel * 1.5, Math.min(bevel, dpt / 2) * 1.25);
  const tip = Math.min(h / 2, Math.max(opts.tip ?? 1 / 16, 2 * roundEff + 1e-3));
  const rw = Math.min(w, opts.ridge ?? 1 / 8);
  let rl = -w / 2 + ap * w - rw / 2;
  rl = Math.min(w / 2 - rw, Math.max(-w / 2, rl));
  const rr = rl + rw;
  const e = 1e-9;
  const pts: Vec2[] = [[-w / 2, 0], [w / 2, 0]];
  if (rr >= w / 2 - e) pts.push([w / 2, h]);
  else pts.push([w / 2, tip], [rr, h]);
  if (rl <= -w / 2 + e) pts.push([-w / 2, h]);
  else pts.push([rl, h], [-w / 2, tip]);
  const o: ExtrudeOpts = { detail: det(opts) };
  return extrude(pts, dpt, { ...o, ...(opts.bevel !== undefined ? { bevel: opts.bevel } : {}), ...(opts.round !== undefined ? { round: opts.round } : {}) });
}

export type ArchKind = "round" | "pointed" | "flat";

export interface ArchOpts extends Q {
  /** round = semicircle / ellipse, pointed = pointed (two arcs), flat = segmental (circle segment). */
  readonly kind?: ArchKind;
  /** Leg (jamb) height: springing line y = legs, base y = 0. At least 1/16 m (vertical lip). */
  readonly legs?: number;
  readonly bevel?: number;
  readonly round?: number;
}

interface ArchCurve {
  readonly pts: Vec2[];
  /** Outward (away from the center) unit normal of the curve; the exact value, not a neighbor average. */
  readonly nrm: Vec2[];
  readonly crownCorner: boolean;
}

/** Shortest leg length of the arch (m): if the given `legs` is shorter, it is raised to this. */
export function archLegMin(opts: { bevel?: number; round?: number } = {}, depth = Infinity): number {
  const bevel = opts.bevel ?? BEVEL_MIN;
  return 2 * Math.max(opts.round ?? bevel * 1.5, Math.min(bevel, depth / 2) * 1.25);
}

/** Arch curve samples: (-s/2, y0) -> apex -> (s/2, y0); in a pointed arch the apex is a corner. */
function archCurve(span: number, rise: number, y0: number, kind: ArchKind, detail: Detail): ArchCurve {
  const n = Math.max(4, 2 * Math.ceil(arcSegs(Math.max(span / 2, rise), 180, detail) / 2));
  const pts: Vec2[] = [];
  const nrm: Vec2[] = [];
  if (kind === "pointed" && rise > span / 2 + 1e-9) {
    const R = (span * span) / 4 / span + (rise * rise) / span;
    const cx = -span / 2 + R;
    const aTop = Math.atan2(rise, -cx);
    const half = n / 2;
    for (let k = 0; k <= half; k++) {
      const a = Math.PI + ((aTop - Math.PI) * k) / half;
      pts.push([cx + R * Math.cos(a), y0 + R * Math.sin(a)]);
      nrm.push([Math.cos(a), Math.sin(a)]);
    }
    pts[0] = [-span / 2, y0];
    pts[half] = [0, y0 + rise];
    for (let k = half - 1; k >= 0; k--) {
      pts.push([-pts[k]![0], pts[k]![1]]);
      nrm.push([-nrm[k]![0], nrm[k]![1]]);
    }
    return { pts, nrm, crownCorner: true };
  }
  if (kind === "flat" && rise < span / 2 - 1e-9) {
    const R = ((span * span) / 4 + rise * rise) / (2 * rise);
    const cy = y0 + rise - R;
    const a0 = Math.atan2(y0 - cy, -span / 2), a1 = Math.atan2(y0 - cy, span / 2);
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n;
      pts.push([R * Math.cos(a), cy + R * Math.sin(a)]);
      nrm.push([Math.cos(a), Math.sin(a)]);
    }
    pts[0] = [-span / 2, y0];
    pts[n] = [span / 2, y0];
    pts[n / 2] = [0, y0 + rise];
    return { pts, nrm, crownCorner: false };
  }
  const A = span / 2, B = rise;
  for (let k = 0; k <= n; k++) {
    const a = Math.PI - (Math.PI * k) / n;
    const x = A * Math.cos(a), y = B * Math.sin(a);
    pts.push([x, y0 + y]);
    nrm.push(v2.normalize([x / (A * A), y / (B * B)]));
  }
  pts[0] = [-A, y0];
  pts[n] = [A, y0];
  pts[n / 2] = [0, y0 + B];
  nrm[0] = [-1, 0];
  nrm[n] = [1, 0];
  return { pts, nrm, crownCorner: false };
}

/**
 * Arch (docs/48 §3.2): span `span`, rise `rise`, ring thickness `thickness`,
 * depth `depth` (z, centered). A single beveled extrusion, legs included (a leg is at least two corner
 * roundings long: a vertical lip, so the bevel arc does not eat into the bounding box; `archLegMin`). Base y = 0, x centered. For a semicircle
 * the springing transition is tangent, for the others it is a beveled corner. Curve normals are exact (so the
 * cross-section does not self-intersect under inward offset).
 */
export function arch(span: number, rise: number, thickness: number, depth: number, opts: ArchOpts = {}): Mesh {
  requirePositive([span, rise, thickness, depth], "arch");
  const d = det(opts);
  const kind = opts.kind ?? "round";
  const bevel = opts.bevel ?? BEVEL_MIN;
  // the leg must be long enough to carry the corner rounding at both of its ends (if the radius is clamped
  // on a short edge, the bevel offset flips the cross-section)
  const L = Math.max(archLegMin({ bevel, ...(opts.round !== undefined ? { round: opts.round } : {}) }, depth), opts.legs ?? 0);
  const a = span / 2 + thickness;
  const inner = archCurve(span, rise, L, kind, d);
  const outer = archCurve(span + 2 * thickness, rise + thickness, L, kind, d);
  const tangentSpring = kind === "round";
  const nodes: PNode[] = [[-a, 0], [-span / 2, 0]];
  // normal pointing out of the material: toward the center on the inner curve, away from the center on the outer curve
  const curve = (c: ArchCurve, rev: boolean, sign: 1 | -1) => {
    const idx = c.pts.map((_, i) => i);
    if (rev) idx.reverse();
    const mid = (c.pts.length - 1) / 2;
    for (const i of idx) {
      const p = c.pts[i]!;
      const nn = c.nrm[i]!;
      const end = i === 0 || i === c.pts.length - 1;
      if ((end && !tangentSpring) || (c.crownCorner && i === mid)) nodes.push(p);
      else nodes.push({ p, n: [nn[0] * sign, nn[1] * sign] });
    }
  };
  curve(inner, false, -1);
  nodes.push([span / 2, 0], [a, 0]);
  curve(outer, true, 1);
  const o: ExtrudeOpts = { detail: d };
  return extrude(nodes, depth, { ...o, ...(opts.bevel !== undefined ? { bevel: opts.bevel } : {}), ...(opts.round !== undefined ? { round: opts.round } : {}) });
}

/** Flat plate (paper class): thin extrusion from a perimeter. */
export function plate(outline: readonly PNode[], thickness: number, q?: Q): Mesh {
  return extrude(outline, thickness, { detail: det(q), bevel: Math.max(BEVEL_MIN, thickness / 2), round: Math.max(BEVEL_MIN * 1.5, thickness) });
}

