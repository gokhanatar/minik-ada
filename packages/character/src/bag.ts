import { roundedBox, type Mesh } from "@minik/geo";
import { BODY } from "./body-table";
import { MeshAcc, type FitSample } from "./builder";
import { clamp, vec, type RV3, type V3 } from "./math";
import type { OffsetField } from "./offset-field";
import { seg, SEG_INDEX, surface, torsoRing, torsoUAtY } from "./segments";
import { B, rigid, type Weight2 } from "./skeleton";
import { channelsOf, num, type PartDef } from "./types";

/**
 * Bag (docs/13 §3.5): the strap is a ribbon swept along the shortest path (Dijkstra + smoothing)
 * on the effective surface (outermost garment) from the shoulder to the opposite hip; it takes its
 * weights from the surface address (it follows the surface). The waist bag is a waistline ring + a
 * pouch at the front. The pouch body is rigid to the hip.
 */

export const STRAP_GAP = 0.4;
export const STRAP_T = 1.4;

export interface UV {
  u: number;
  v: number;
}

/** Point and normal addressed by (u, v) on the effective body surface. */
export function eff(f: OffsetField, u: number, v: number, extra = 0): { p: V3; n: V3; base: V3 } {
  const s = seg("torso");
  const vv = ((v % 1) + 1) % 1;
  const { p, n } = surface(s, u, vv);
  return { p: vec.madd(p, n, f.top("torso", u, vv) + extra), n, base: p };
}

/** Dijkstra on the grid; `allow` is a node filter. Returned path (u, v unwrapped). */
export function geodesic(f: OffsetField, a: UV, b: UV, allow: (p: RV3) => boolean): UV[] {
  const { rows, cols } = f.grid("torso");
  const R = rows.length;
  const pos: V3[] = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < cols; c++) pos.push(eff(f, rows[r]!, c / cols).p);
  const nearest = (q: UV) => {
    const target = eff(f, q.u, q.v).p;
    let best = 0, bd = Infinity;
    pos.forEach((p, i) => {
      const d = vec.dist(p, target);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };
  const s0 = nearest(a), s1 = nearest(b);
  const dist = new Float64Array(R * cols).fill(Infinity);
  const prev = new Int32Array(R * cols).fill(-1);
  const done = new Uint8Array(R * cols);
  dist[s0] = 0;
  for (;;) {
    let i = -1, bd = Infinity;
    for (let k = 0; k < dist.length; k++) if (!done[k] && dist[k]! < bd) {
      bd = dist[k]!;
      i = k;
    }
    if (i < 0 || i === s1) break;
    done[i] = 1;
    const r = Math.floor(i / cols), c = i % cols;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const rr = r + dr;
        if (rr < 0 || rr >= R) continue;
        const j = rr * cols + ((c + dc + cols) % cols);
        if (done[j] || (!allow(pos[j]!) && j !== s1)) continue;
        const nd = dist[i]! + vec.dist(pos[i]!, pos[j]!);
        if (nd < dist[j]!) {
          dist[j] = nd;
          prev[j] = i;
        }
      }
    }
  }
  const path: UV[] = [];
  for (let k = s1; k >= 0; k = prev[k]!) path.push({ u: rows[Math.floor(k / cols)]!, v: (k % cols) / cols });
  path.reverse();
  path[0] = { ...a };
  path[path.length - 1] = { ...b };
  // unwrap v
  for (let i = 1; i < path.length; i++) {
    let v = path[i]!.v;
    while (v - path[i - 1]!.v > 0.5) v -= 1;
    while (v - path[i - 1]!.v < -0.5) v += 1;
    path[i]!.v = v;
  }
  return path;
}

export function chaikin(pts: UV[], iters: number): UV[] {
  let p = pts;
  for (let k = 0; k < iters; k++) {
    const out: UV[] = [p[0]!];
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i]!, b = p[i + 1]!;
      out.push({ u: a.u * 0.75 + b.u * 0.25, v: a.v * 0.75 + b.v * 0.25 }, { u: a.u * 0.25 + b.u * 0.75, v: a.v * 0.25 + b.v * 0.75 });
    }
    out.push(p[p.length - 1]!);
    p = out;
  }
  return p;
}

export function resample(f: OffsetField, pts: UV[], n: number): UV[] {
  const P = pts.map((q) => eff(f, q.u, q.v).p);
  const acc = [0];
  for (let i = 1; i < P.length; i++) acc.push(acc[i - 1]! + vec.dist(P[i - 1]!, P[i]!));
  const L = acc[acc.length - 1]!;
  const out: UV[] = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const t = (L * k) / n;
    while (j < acc.length - 2 && acc[j + 1]! < t) j++;
    const f0 = (t - acc[j]!) / Math.max(1e-9, acc[j + 1]! - acc[j]!);
    const a = pts[j]!, b = pts[j + 1]!;
    out.push({ u: a.u + (b.u - a.u) * f0, v: a.v + (b.v - a.v) * f0 });
  }
  return out;
}

/** Ribbon: along the center path, the width opens on the surface via the (u, v) Jacobian. */
export function ribbon(f: OffsetField, path: UV[], width: number, color: number, acc: MeshAcc, samples: FitSample[], tag: string): void {
  const s = seg("torso");
  const n = path.length;
  const rows: number[][] = [];
  const start = acc.count;
  for (let i = 0; i < n; i++) {
    const q = path[i]!;
    const a = eff(f, q.u, q.v);
    const qa = path[Math.max(0, i - 1)]!, qb = path[Math.min(n - 1, i + 1)]!;
    const T = vec.norm(vec.sub(eff(f, qb.u, qb.v).p, eff(f, qa.u, qa.v).p));
    const side = vec.norm(vec.cross(a.n, T));
    // convert the side direction to a (du, dv) step
    const eps = 1e-3;
    const pu = vec.scale(vec.sub(s.point(clamp(q.u + eps, 0, 1), mod1(q.v)), s.point(clamp(q.u - eps, 0, 1), mod1(q.v))), 1 / (2 * eps));
    const pv = vec.scale(vec.sub(s.point(q.u, mod1(q.v + eps)), s.point(q.u, mod1(q.v - eps))), 1 / (2 * eps));
    const g11 = vec.dot(pu, pu), g12 = vec.dot(pu, pv), g22 = vec.dot(pv, pv);
    const b1 = vec.dot(pu, side), b2 = vec.dot(pv, side);
    const det = g11 * g22 - g12 * g12;
    const du = (b1 * g22 - b2 * g12) / det, dv = (b2 * g11 - b1 * g12) / det;
    const row: number[] = [];
    const prof: [number, number][] = [
      [-0.5, 0],
      [-0.42, 1],
      [0.42, 1],
      [0.5, 0],
    ];
    for (const [o, up] of prof) {
      const uu = clamp(q.u + du * o * width, 0, 1), vv = q.v + dv * o * width;
      const e = eff(f, uu, vv);
      const d = f.top("torso", uu, mod1(vv)) + STRAP_GAP + up * STRAP_T;
      const p = vec.madd(e.base, e.n, d);
      row.push(acc.add(p, e.n, color, s.weight(uu, mod1(vv), e.base)));
      if (up === 0) samples.push({ seg: SEG_INDEX.torso, u: uu, v: mod1(vv), d, below: f.top("torso", uu, mod1(vv)), tag });
    }
    rows.push(row);
  }
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 3; j++) acc.quad(rows[i]![j]!, rows[i]![j + 1]!, rows[i + 1]![j + 1]!, rows[i + 1]![j]!);
  acc.smoothNormals(start);
}

export const mod1 = (v: number) => ((v % 1) + 1) % 1;

export function addGeo(acc: MeshAcc, m: Mesh, origin: RV3, axes: readonly [RV3, RV3, RV3], color: number, w: Weight2): void {
  const base = acc.count;
  for (let i = 0; i < m.positions.length; i += 3) {
    const x = m.positions[i]!, y = m.positions[i + 1]!, z = m.positions[i + 2]!;
    const nx = m.normals[i]!, ny = m.normals[i + 1]!, nz = m.normals[i + 2]!;
    const p = vec.add(origin, vec.add(vec.add(vec.scale(axes[0], x), vec.scale(axes[1], y)), vec.scale(axes[2], z)));
    const n = vec.norm(vec.add(vec.add(vec.scale(axes[0], nx), vec.scale(axes[1], ny)), vec.scale(axes[2], nz)));
    acc.add(p, n, color, w);
  }
  for (let i = 0; i < m.indices.length; i += 3) acc.tri(base + m.indices[i]!, base + m.indices[i + 1]!, base + m.indices[i + 2]!);
}

export interface BagResult {
  /** Vertex range of the pouch (rigid). */
  readonly pouch: { start: number; end: number; triStart: number; bone: number };
  readonly contacts: { p: V3; surface: V3 }[];
}

/** Pouch: rounded box with its back face resting on the effective surface + flap + buckle. */
function pouch(f: OffsetField, at: UV, size: V3, ch: { A: number; B: number; C: number }, acc: MeshAcc, _detail: 0 | 1): BagResult["pouch"] & { contact: { p: V3; surface: V3 } } {
  const start = acc.count;
  const triStart = acc.tris;
  const e = eff(f, at.u, at.v);
  // pouch standing vertically on the side surface of the body: horizontal outward normal
  const out = vec.norm([e.n[0], 0, e.n[2]]);
  const up: V3 = [0, 1, 0];
  const right = vec.norm(vec.cross(up, out));
  // along its height the pouch is pushed outward relative to the outermost point beneath it
  let push = 0;
  for (const dy of [-size[1] / 2, 0, size[1] / 2]) {
    const uu = torsoUAtY(e.p[1] + dy);
    for (const dv of [-0.03, 0, 0.03]) {
      const q = eff(f, uu, at.v + dv);
      push = Math.max(push, vec.dot(vec.sub(q.p, e.p), out));
    }
  }
  const c = vec.madd(e.p, out, push + size[2] / 2 + 0.5);
  const w = rigid(B.hips);
  const body = roundedBox(size, Math.min(2.6, size[2] / 2 - 0.2), { detail: 1 });
  addGeo(acc, body, c, [right, up, out], ch.A, w);
  const flap = roundedBox([size[0] + 0.8, size[1] * 0.42, 1.6], 0.75, { detail: 1 });
  addGeo(acc, flap, vec.add(vec.madd(c, out, size[2] / 2 + 0.2), [0, size[1] * 0.27, 0]), [right, up, out], ch.B, w);
  const buckle = roundedBox([3.2, 2.6, 1.2], 0.5, { detail: 2 });
  addGeo(acc, buckle, vec.add(vec.madd(c, out, size[2] / 2 + 1.1), [0, size[1] * 0.08, 0]), [right, up, out], ch.C, w);
  acc.smoothNormals(start);
  const back = vec.madd(c, out, -size[2] / 2);
  return { start, end: acc.count, triStart, bone: B.hips, contact: { p: back, surface: vec.madd(e.p, out, push) } };
}

export function buildBag(part: PartDef, colors: readonly number[] | undefined, f: OffsetField, detail: 0 | 1, acc: MeshAcc): BagResult {
  const p = part.fit.kind === "anchor" ? (part.fit.params ?? {}) : {};
  const ch = channelsOf(part, colors);
  const kind = num(p, "kind", 0); // 0 crossbody, 1 waist
  const width = clamp(num(p, "strapW", 6), 5, 8);
  const samples: FitSample[] = [];
  const contacts: { p: V3; surface: V3 }[] = [];
  let res: BagResult["pouch"];
  if (kind === 1) {
    const beltY = clamp(num(p, "beltY", 100), 92, 112);
    const u = torsoUAtY(beltY);
    const { cols } = f.grid("torso");
    const ring: UV[] = [];
    const n = detail ? cols : cols * 2;
    for (let k = 0; k <= n; k++) ring.push({ u, v: k / n });
    ribbon(f, ring, width, ch.B, acc, samples, part.id);
    const pc = pouch(f, { u: torsoUAtY(beltY - 6), v: 0.17 }, [15, 11, 6], ch, acc, detail);
    res = pc;
    contacts.push(pc.contact);
  } else {
    // crossbody: over the right (D) shoulder to the side of the left (S) hip
    const shoulderU = uAtRingA(23);
    const A: UV = { u: shoulderU, v: 0.75 };
    const hipY = 98;
    const Bp: UV = { u: torsoUAtY(hipY), v: 0.3 };
    const fr = resample(f, chaikin(geodesic(f, A, Bp, (q) => q[2] >= -1), 3), detail ? 10 : 16);
    const bk = resample(f, chaikin(geodesic(f, A, { u: Bp.u, v: 0.2 }, (q) => q[2] <= 1), 3), detail ? 10 : 16);
    ribbon(f, fr, width, ch.B, acc, samples, part.id);
    ribbon(f, bk, width, ch.B, acc, samples, part.id);
    const size: V3 = [clamp(num(p, "pw", 16), 12, 22), clamp(num(p, "ph", 14), 10, 18), clamp(num(p, "pd", 7), 5, 9)];
    const pc = pouch(f, { u: torsoUAtY(hipY - 8), v: 0.27 }, size, ch, acc, detail);
    res = pc;
    contacts.push(pc.contact);
  }
  acc.samples.push(...samples);
  return { pouch: res, contacts };
}

export function uAtRingA(a: number): number {
  let lo = torsoUAtY(BODY.y.shoulder), hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (torsoRing(m).a > a) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
