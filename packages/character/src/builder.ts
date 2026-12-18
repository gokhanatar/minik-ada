import { SEG_INDEX, surface, type SegDef } from "./segments";
import { rigid, type Weight2 } from "./skeleton";
import { vec, type RV3, type V3 } from "./math";

/**
 * Character mesh accumulator: position, normal, palette color (ColorIx), two bone influences.
 * Segment patches are cut on the (u, v) grid with marching squares; the cut edge ends in a lip
 * that drops to the layer beneath (docs/13 §3.3 rule 6).
 */

export interface FitSample {
  /** Segment index */
  readonly seg: number;
  readonly u: number;
  readonly v: number;
  /** Offset of this vertex (ab). */
  readonly d: number;
  /** Offset of the outermost surface beneath it (ab). */
  readonly below: number;
  /** Part label (for reports). */
  readonly tag: string;
}

export class MeshAcc {
  readonly pos: number[] = [];
  readonly nrm: number[] = [];
  readonly col: number[] = [];
  readonly bi: number[] = [];
  readonly bw: number[] = [];
  readonly idx: number[] = [];
  readonly samples: FitSample[] = [];

  get count(): number {
    return this.pos.length / 3;
  }

  get tris(): number {
    return this.idx.length / 3;
  }

  add(p: RV3, n: RV3, color: number, w: Weight2): number {
    const i = this.pos.length / 3;
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(n[0], n[1], n[2]);
    this.col.push(color);
    this.bi.push(w.b0, w.b1);
    this.bw.push(w.w0, w.w1);
    return i;
  }

  p(i: number): V3 {
    return [this.pos[i * 3]!, this.pos[i * 3 + 1]!, this.pos[i * 3 + 2]!];
  }

  n(i: number): V3 {
    return [this.nrm[i * 3]!, this.nrm[i * 3 + 1]!, this.nrm[i * 3 + 2]!];
  }

  /** Picks the winding from the vertex normals; skips zero-area triangles. */
  tri(a: number, b: number, c: number): void {
    if (a === b || b === c || a === c) return;
    const pa = this.p(a);
    const fn = vec.cross(vec.sub(this.p(b), pa), vec.sub(this.p(c), pa));
    if (vec.dot(fn, fn) < 1e-10) return;
    const ns = vec.add(vec.add(this.n(a), this.n(b)), this.n(c));
    if (vec.dot(fn, ns) < 0) this.idx.push(a, c, b);
    else this.idx.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  append(o: MeshAcc): void {
    const base = this.count;
    this.pos.push(...o.pos);
    this.nrm.push(...o.nrm);
    this.col.push(...o.col);
    this.bi.push(...o.bi);
    this.bw.push(...o.bw);
    for (const i of o.idx) this.idx.push(i + base);
    this.samples.push(...o.samples);
  }

  /**
   * Area-weighted smooth normals; vertices at the same position (pole, seam) are merged.
   * With `from`, only a given vertex range is recomputed.
   */
  smoothNormals(from = 0): void {
    const n = this.count;
    const key = (i: number) => `${Math.round(this.pos[i * 3]! * 1000)},${Math.round(this.pos[i * 3 + 1]! * 1000)},${Math.round(this.pos[i * 3 + 2]! * 1000)}`;
    const group = new Int32Array(n).fill(-1);
    const map = new Map<string, number>();
    for (let i = from; i < n; i++) {
      const k = key(i);
      let g = map.get(k);
      if (g === undefined) {
        g = map.size;
        map.set(k, g);
      }
      group[i] = g;
    }
    const acc = new Float64Array(map.size * 3);
    for (let t = 0; t < this.idx.length; t += 3) {
      const a = this.idx[t]!, b = this.idx[t + 1]!, c = this.idx[t + 2]!;
      if (a < from || b < from || c < from) continue;
      const pa = this.p(a);
      const fn = vec.cross(vec.sub(this.p(b), pa), vec.sub(this.p(c), pa));
      for (const k of [a, b, c]) {
        const g = group[k]! * 3;
        acc[g] = acc[g]! + fn[0];
        acc[g + 1] = acc[g + 1]! + fn[1];
        acc[g + 2] = acc[g + 2]! + fn[2];
      }
    }
    for (let i = from; i < n; i++) {
      const g = group[i]! * 3;
      const v: V3 = [acc[g]!, acc[g + 1]!, acc[g + 2]!];
      if (vec.dot(v, v) <= 0) continue;
      const m = vec.norm(v);
      this.nrm[i * 3] = m[0];
      this.nrm[i * 3 + 1] = m[1];
      this.nrm[i * 3 + 2] = m[2];
    }
  }
}

// ---------------------------------------------------------------- segment patch

export interface PatchSpec {
  readonly seg: SegDef;
  readonly rows: readonly number[];
  readonly cols: number;
  /** Coverage field (ab; >= 0 inside). */
  readonly field: (u: number, v: number, p: V3) => number;
  /** Adresteki ofset (ab). */
  readonly offset: (u: number, v: number) => number;
  /** If given, a lip dropping to this offset is added on the cut edge. */
  readonly lip?: (u: number, v: number) => number;
  /** Lip only at edge points where this predicate holds (no lip at a color boundary). */
  readonly lipAt?: (u: number, v: number, p: V3) => boolean;
  readonly color: (u: number, v: number, p: V3) => number;
  /** Cell to skip (masking). */
  readonly skipCell?: (r: number, c: number) => boolean;
  /** Fit-test samples: offset of the surface beneath. */
  readonly below?: (u: number, v: number) => number;
  readonly tag: string;
  readonly weight?: (u: number, v: number, p: V3) => Weight2;
}

export interface PatchResult {
  /** Cells that produce polygons (r * cols + c). */
  readonly cells: Set<number>;
  readonly vertexCount: number;
}

interface Node {
  u: number;
  v: number;
  f: number;
}

/** Coverage patch on a segment via marching squares. Vertices and edge points are shared (watertight). */
export function buildPatch(spec: PatchSpec, acc: MeshAcc): PatchResult {
  const { seg: s, rows, cols } = spec;
  const R = rows.length;
  const nodes: Node[] = [];
  for (let r = 0; r < R; r++) {
    for (let c = 0; c <= cols; c++) {
      const u = rows[r]!, v = c / cols;
      const p = s.point(u, v % 1);
      nodes.push({ u, v, f: spec.field(u, v % 1, p) });
    }
  }
  const node = (r: number, c: number) => nodes[r * (cols + 1) + c]!;
  const vmap = new Map<string, number>();
  const start = acc.count;
  const emit = (key: string, u: number, v: number, d: number, tag: string, isLip: boolean): number => {
    const k = isLip ? `L${key}` : key;
    let i = vmap.get(k);
    if (i !== undefined) return i;
    const vv = ((v % 1) + 1) % 1;
    const { p: base, n } = surface(s, u, vv);
    const p = vec.madd(base, n, d);
    const w = spec.weight ? spec.weight(u, vv, base) : s.weight(u, vv, base);
    i = acc.add(p, n, spec.color(u, vv, base), w);
    vmap.set(k, i);
    if (spec.below) acc.samples.push({ seg: segIndexOf(s), u, v: vv, d, below: spec.below(u, vv), tag });
    return i;
  };
  const cornerKey = (r: number, c: number) => `c${r}:${c % cols}`;
  const cornerV = (r: number, c: number) => {
    const nd = node(r, c);
    return emit(cornerKey(r, c), nd.u, nd.v, spec.offset(nd.u, nd.v % 1), spec.tag, false);
  };
  type PV = { key: string; u: number; v: number; corner: boolean };
  const edgePoint = (r0: number, c0: number, r1: number, c1: number): PV => {
    const a = node(r0, c0), b = node(r1, c1);
    const t = a.f / (a.f - b.f);
    const ka = cornerKey(r0, c0), kb = cornerKey(r1, c1);
    const key = ka < kb ? `e${ka}|${kb}` : `e${kb}|${ka}`;
    return { key, u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, corner: false };
  };
  const cells = new Set<number>();
  const lipEdges: [PV, PV][] = [];
  for (let r = 0; r < R - 1; r++) {
    for (let c = 0; c < cols; c++) {
      if (spec.skipCell?.(r, c)) continue;
      const cr: [number, number][] = [
        [r, c],
        [r, c + 1],
        [r + 1, c + 1],
        [r + 1, c],
      ];
      const ins = cr.map(([rr, cc]) => node(rr, cc).f >= 0);
      const nIn = ins.filter(Boolean).length;
      if (nIn === 0) continue;
      const corner = (k: number): PV => {
        const [rr, cc] = cr[k]!;
        const nd = node(rr, cc);
        return { key: cornerKey(rr, cc), u: nd.u, v: nd.v, corner: true };
      };
      const edge = (k: number): PV => {
        const [r0, c0] = cr[k]!;
        const [r1, c1] = cr[(k + 1) % 4]!;
        return edgePoint(r0, c0, r1, c1);
      };
      const polys: PV[][] = [];
      const saddle = nIn === 2 && ins[0] === ins[2];
      if (saddle) {
        const uc = (node(r, c).u + node(r + 1, c).u) / 2;
        const vc = (node(r, c).v + node(r, c + 1).v) / 2;
        const fc = spec.field(uc, vc % 1, s.point(uc, vc % 1));
        if (fc < 0) {
          // two separate corner pieces
          for (const k of [0, 1, 2, 3]) if (ins[k]) polys.push([corner(k), edge(k), edge((k + 3) % 4)]);
        }
      }
      if (polys.length === 0) {
        const poly: PV[] = [];
        for (let k = 0; k < 4; k++) {
          if (ins[k]) poly.push(corner(k));
          if (ins[k] !== ins[(k + 1) % 4]) poly.push(edge(k));
        }
        polys.push(poly);
      }
      cells.add(r * cols + c);
      for (const poly of polys) {
        const ids = poly.map((q) =>
          q.corner ? cornerV(...(parseCorner(q.key) as [number, number])) : emit(q.key, q.u, q.v, spec.offset(q.u, ((q.v % 1) + 1) % 1), spec.tag, false),
        );
        for (let k = 1; k + 1 < ids.length; k++) acc.tri(ids[0]!, ids[k]!, ids[k + 1]!);
        if (spec.lip) {
          for (let k = 0; k < poly.length; k++) {
            const a = poly[k]!, b = poly[(k + 1) % poly.length]!;
            if (a.corner || b.corner) continue;
            if (spec.lipAt) {
              const va = ((a.v % 1) + 1) % 1, vb = ((b.v % 1) + 1) % 1;
              if (!spec.lipAt(a.u, va, s.point(a.u, va)) || !spec.lipAt(b.u, vb, s.point(b.u, vb))) continue;
            }
            lipEdges.push([a, b]);
          }
        }
      }
    }
  }
  if (spec.lip) {
    for (const [a, b] of lipEdges) {
      const ta = emit(a.key, a.u, a.v, spec.offset(a.u, ((a.v % 1) + 1) % 1), spec.tag, false);
      const tb = emit(b.key, b.u, b.v, spec.offset(b.u, ((b.v % 1) + 1) % 1), spec.tag, false);
      const la = emit(a.key, a.u, a.v, spec.lip(a.u, ((a.v % 1) + 1) % 1), spec.tag + ":lip", true);
      const lb = emit(b.key, b.u, b.v, spec.lip(b.u, ((b.v % 1) + 1) % 1), spec.tag + ":lip", true);
      // the outer face normal is smoothed afterward so the lip normal stays tangent to the surface
      acc.quad(ta, tb, lb, la);
    }
  }
  return { cells, vertexCount: acc.count - start };

  function parseCorner(key: string): [number, number] {
    const [a, b] = key.slice(1).split(":");
    return [Number(a), Number(b)];
  }
}

function segIndexOf(s: SegDef): number {
  return SEG_INDEX[s.id];
}

// ---------------------------------------------------------------- serbest geometri

/** Ellipsoid: center, three axes (unit) and radii. */
export function ellipsoid(
  acc: MeshAcc,
  c: RV3,
  axes: readonly [RV3, RV3, RV3],
  radii: RV3,
  color: number,
  w: Weight2,
  rows = 8,
  cols = 12,
): void {
  const ids: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const th = (Math.PI * r) / rows;
    for (let k = 0; k <= cols; k++) {
      const ph = (2 * Math.PI * k) / cols;
      const l: V3 = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      const p = vec.add(c, vec.add(vec.add(vec.scale(axes[0], l[0] * radii[0]), vec.scale(axes[1], l[1] * radii[1])), vec.scale(axes[2], l[2] * radii[2])));
      const nl: V3 = [l[0] / radii[0], l[1] / radii[1], l[2] / radii[2]];
      const n = vec.norm(vec.add(vec.add(vec.scale(axes[0], nl[0]), vec.scale(axes[1], nl[1])), vec.scale(axes[2], nl[2])));
      ids.push(acc.add(p, n, color, w));
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const a = ids[r * (cols + 1) + k]!, b = ids[r * (cols + 1) + k + 1]!, cc = ids[(r + 1) * (cols + 1) + k + 1]!, d = ids[(r + 1) * (cols + 1) + k]!;
      acc.quad(a, b, cc, d);
    }
  }
}

/**
 * Tube sweep: circular or rounded cross-section along a path; rotation-minimizing frame.
 * `radius` is the per-point radius; `caps` closes the ends with hemisphere-like caps.
 */
export function tube(
  acc: MeshAcc,
  path: readonly RV3[],
  radius: (i: number) => number,
  color: (i: number) => number,
  weight: (i: number) => Weight2,
  opts: { segs?: number; caps?: boolean; aspect?: number; up?: RV3 } = {},
): void {
  const n = path.length;
  if (n < 2) return;
  const segs = opts.segs ?? 8;
  const T: V3[] = path.map((_, i) => vec.norm(vec.sub(path[Math.min(n - 1, i + 1)]!, path[Math.max(0, i - 1)]!)));
  const up = opts.up ?? [0, 1, 0];
  let r0 = vec.cross(T[0]!, up);
  if (vec.len(r0) < 1e-6) r0 = vec.cross(T[0]!, [1, 0, 0]);
  const Rs: V3[] = [vec.norm(r0)];
  for (let i = 1; i < n; i++) {
    const prev = Rs[i - 1]!;
    const t = T[i]!;
    const proj = vec.sub(prev, vec.scale(t, vec.dot(prev, t)));
    Rs.push(vec.len(proj) > 1e-9 ? vec.norm(proj) : prev);
  }
  const asp = opts.aspect ?? 1;
  const ring: number[][] = [];
  for (let i = 0; i < n; i++) {
    const R = Rs[i]!, U = vec.norm(vec.cross(R, T[i]!));
    const rad = radius(i);
    const row: number[] = [];
    for (let k = 0; k < segs; k++) {
      const a = (2 * Math.PI * k) / segs;
      const off = vec.add(vec.scale(R, Math.cos(a) * rad), vec.scale(U, Math.sin(a) * rad * asp));
      const nn = vec.norm(vec.add(vec.scale(R, Math.cos(a) * asp), vec.scale(U, Math.sin(a))));
      row.push(acc.add(vec.add(path[i]!, off), nn, color(i), weight(i)));
    }
    ring.push(row);
  }
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < segs; k++) {
      const k1 = (k + 1) % segs;
      acc.quad(ring[i]![k]!, ring[i]![k1]!, ring[i + 1]![k1]!, ring[i + 1]![k]!);
    }
  }
  if (opts.caps ?? true) {
    for (const [i, s] of [
      [0, -1],
      [n - 1, 1],
    ] as const) {
      const rad = radius(i) * 0.6;
      const c = acc.add(vec.madd(path[i]!, T[i]!, s * rad), vec.scale(T[i]!, s), color(i), weight(i));
      for (let k = 0; k < segs; k++) acc.tri(c, ring[i]![k]!, ring[i]![(k + 1) % segs]!);
    }
  }
}

/** Closed flat polygon plate (two faces + rim), thickness along `normal`. The polygon is assumed convex. */
export function slab(acc: MeshAcc, outline: readonly RV3[], normal: RV3, thick: number, color: number, w: Weight2): void {
  const n = outline.length;
  const top = outline.map((p) => acc.add(vec.madd(p, normal, thick / 2), normal, color, w));
  const bot = outline.map((p) => acc.add(vec.madd(p, normal, -thick / 2), vec.scale(normal, -1), color, w));
  for (let i = 1; i + 1 < n; i++) {
    acc.tri(top[0]!, top[i]!, top[i + 1]!);
    acc.tri(bot[0]!, bot[i]!, bot[i + 1]!);
  }
  const c = outline.reduce((s, p) => vec.add(s, p), [0, 0, 0] as V3);
  const center = vec.scale(c, 1 / n);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const mid = vec.lerp(outline[i]!, outline[j]!, 0.5);
    const out = vec.norm(vec.sub(mid, center));
    const a = acc.add(vec.madd(outline[i]!, normal, thick / 2), out, color, w);
    const b = acc.add(vec.madd(outline[j]!, normal, thick / 2), out, color, w);
    const cc = acc.add(vec.madd(outline[j]!, normal, -thick / 2), out, color, w);
    const d = acc.add(vec.madd(outline[i]!, normal, -thick / 2), out, color, w);
    acc.quad(a, b, cc, d);
  }
}

export { rigid };
