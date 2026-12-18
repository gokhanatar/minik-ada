import { BODY } from "./body-table";
import { buildPatch, ellipsoid, MeshAcc, tube } from "./builder";
import { clamp, smoothstep, vec, type RV3, type V3 } from "./math";
import { bandMinY, bandPlane, seatPlane, type HairModel, type Seat } from "./hair";
import { HEAD_CENTER, headRadius, headUV, seg, segGrid, surface } from "./segments";
import { B, rigid } from "./skeleton";
import { channelsOf, num, type PartDef } from "./types";

/**
 * Hat (docs/13 §3.5, §3.7): the inner surface is the effective head surface (compressed hair `c` if there is hair,
 * otherwise skin). On the head grid, everything above the seating plane is the hat shell; the edge lip drops
 * to the inner surface. Class A is a band strip over the head, B cap + visor, C beanie + pom-pom, D wide brim.
 */

const CLS = ["A", "B", "C", "D", "E"] as const;
export const HAT_T = 2;

export function seatOf(part: PartDef): Seat {
  const p = part.fit.kind === "anchor" ? (part.fit.params ?? {}) : {};
  const cls = CLS[clamp(num(p, "cls", 1), 0, 4)]!;
  const seat: Seat = {
    cls,
    depth: clamp(num(p, "depth", 32), 20, 90),
    tilt: clamp(num(p, "tilt", 0), -10, 15),
    bandTilt: num(p, "bandTilt", -18),
    bandHalf: num(p, "bandHalf", 4),
    ...(cls === "D" ? { brim: { w: num(p, "brimW", 24), droop: num(p, "brimDroop", 3), t: 2 } } : {}),
  };
  return seat;
}

/** Coverage field of the hat on the head grid (>= 0 under the hat). */
export function hatField(seat: Seat): (u: number, v: number, p: RV3) => number {
  if (seat.cls === "A") {
    const bp = bandPlane(seat);
    const half = seat.bandHalf ?? 4;
    return (_u, _v, p) => Math.min(half - Math.abs(vec.dot(vec.sub(p, bp.q), bp.n)), p[1] - bandMinY());
  }
  const sp = seatPlane(seat);
  return (_u, _v, p) => vec.dot(vec.sub(p, sp.q), sp.n);
}

export interface HatInfo {
  readonly seat: Seat;
  /** Vertex range of the rigid part. */
  readonly topY: number;
}

export function buildHat(part: PartDef, colors: readonly number[] | undefined, hair: HairModel, detail: 0 | 1, acc: MeshAcc): HatInfo {
  const p = part.fit.kind === "anchor" ? (part.fit.params ?? {}) : {};
  const seat = seatOf(part);
  const ch = channelsOf(part, colors);
  const s = seg("head");
  const grid = segGrid(s, detail);
  const inner = (u: number, v: number) => hair.thick(u, v, s.point(u, v));
  const w = rigid(B.head);
  const start = acc.count;
  const field = hatField(seat);
  if (seat.cls === "A") {
    buildBand(seat, hair, ch.A, ch.B, detail, acc, num(p, "bow", 1) === 1);
    acc.smoothNormals(start);
    return { seat, topY: BODY.y.top + 6 };
  }
  const sp = seatPlane(seat);
  const cuffH = num(p, "cuff", 0);
  const extra = (pp: RV3) => {
    const h = vec.dot(vec.sub(pp, sp.q), sp.n);
    if (seat.cls === "C") return (cuffH > 0 && h < cuffH ? 1.8 * smoothstep(cuffH, cuffH - 2, h) : 0) + 1.5 * smoothstep(seat.depth * 0.5, seat.depth, h);
    if (seat.cls === "B") return 1.2 * smoothstep(seat.depth * 0.3, seat.depth, h);
    return 0;
  };
  if (seat.cls !== "D") {
    const regs: { f: ((u: number, v: number, p: V3) => number) | null; color: number }[] = [];
    if (seat.cls === "C" && cuffH > 0) regs.push({ f: (_u, _v, pp) => cuffH - vec.dot(vec.sub(pp, sp.q), sp.n), color: ch.B });
    regs.push({ f: null, color: ch.A });
    regs.forEach((reg, i) => {
      const prev = regs.slice(0, i).map((q) => q.f).filter((x): x is (u: number, v: number, p: V3) => number => x !== null);
      const fld = (u: number, v: number, pp: V3) => {
        let m = field(u, v, pp);
        if (reg.f) m = Math.min(m, reg.f(u, v, pp));
        for (const q of prev) m = Math.min(m, -q(u, v, pp));
        return m;
      };
      buildPatch(
        {
          seg: s,
          rows: grid.rows,
          cols: grid.cols,
          field: fld,
          offset: (u, v) => inner(u, v) + HAT_T + extra(s.point(u, v)),
          lip: (u, v) => inner(u, v),
          lipAt: (u, v, pp) => field(u, v, pp) <= fld(u, v, pp) + 1e-3,
          color: () => reg.color,
          weight: () => w,
          below: (u, v) => inner(u, v),
          tag: part.id,
        },
        acc,
      );
    });
  }
  // seating ring (intersection of the plane with the head surface), per column
  const N = detail ? 14 : 24;
  const ring: { v: number; u: number; p: V3; n: V3 }[] = [];
  for (let k = 0; k < N; k++) {
    const v = k / N;
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (field(m, v, s.point(m, v)) > 0) lo = m;
      else hi = m;
    }
    const u = (lo + hi) / 2;
    const sf = surface(s, u, v);
    ring.push({ v, u, p: sf.p, n: sf.n });
  }
  const rimPt = (k: number, add: number): V3 => {
    const r = ring[((k % N) + N) % N]!;
    return vec.madd(r.p, r.n, inner(r.u, r.v) + HAT_T + add);
  };
  let topY = BODY.y.top + HAT_T + 3;
  if (seat.cls === "B") {
    // visor: slanted plate extending forward from the front arc v 0.37..0.63
    const len = num(p, "visor", 24);
    const M = detail ? 6 : 12;
    const top: number[] = [], bot: number[] = [], outerT: number[] = [], outerB: number[] = [];
    const fwd: V3 = [0, 0, 1];
    for (let i = 0; i <= M; i++) {
      const t = i / M;
      const v = 0.37 + 0.26 * t;
      const k = v * N;
      const k0 = Math.floor(k), fk = k - k0;
      const base = vec.lerp(rimPt(k0, -0.4), rimPt(k0 + 1, -0.4), fk);
      const reach = len * Math.pow(Math.sin(Math.PI * t), 0.55);
      const dir = vec.norm(vec.add(vec.scale(vec.norm([base[0], 0, base[2]]), 0.55), vec.scale(fwd, 0.85)));
      const tip = vec.add(vec.madd(base, dir, reach), [0, -0.28 * reach, 0]);
      const nUp = vec.norm([0, 1, 0.25]);
      top.push(acc.add(vec.madd(base, nUp, 0.9), nUp, ch.B, w));
      bot.push(acc.add(vec.madd(base, nUp, -0.9), vec.scale(nUp, -1), ch.B, w));
      outerT.push(acc.add(vec.madd(tip, nUp, 0.8), nUp, ch.B, w));
      outerB.push(acc.add(vec.madd(tip, nUp, -0.8), vec.scale(nUp, -1), ch.B, w));
    }
    for (let i = 0; i < M; i++) {
      acc.quad(top[i]!, top[i + 1]!, outerT[i + 1]!, outerT[i]!);
      acc.quad(bot[i]!, bot[i + 1]!, outerB[i + 1]!, outerB[i]!);
      acc.quad(outerT[i]!, outerT[i + 1]!, outerB[i + 1]!, outerB[i]!);
    }
    // button
    const tp = surface(s, 0, 0);
    ellipsoid(acc, vec.madd(tp.p, tp.n, inner(0, 0) + HAT_T + 1.2 + 1.2), [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [3, 1.6, 3], ch.B, w, 3, 8);
  }
  if (seat.cls === "C" && num(p, "pom", 1) === 1) {
    const tp = surface(s, 0, 0);
    const c = vec.madd(tp.p, tp.n, inner(0, 0) + HAT_T + 1.5 + 6.5);
    ellipsoid(acc, c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [8, 7.2, 8], ch.B, w, detail ? 5 : 6, detail ? 8 : 10);
    topY = c[1] + 7.2;
  }
  if (seat.cls === "D") topY = buildBrimHat(seat, ring.map((r, k) => ({ ...r, p0: rimPt(k, 0) })), ch.A, ch.B, num(p, "crownH", 34), detail, acc, w);
  acc.smoothNormals(start);
  return { seat, topY };
}

/** Wide-brimmed hat: crown rising from the seating ring + band + drooping brim. */
function buildBrimHat(seat: Seat, ring: { p0: V3; n: V3 }[], cA: number, cB: number, crownH: number, detail: 0 | 1, acc: MeshAcc, w: ReturnType<typeof rigid>): number {
  const N = ring.length;
  const sp = seatPlane(seat);
  const axisBase = vec.madd([HEAD_CENTER[0], 0, HEAD_CENTER[2]], [0, 1, 0], sp.q[1]);
  const headTop = BODY.y.top + 3 + HAT_T;
  const height = Math.max(crownH, headTop + 4 - sp.q[1]);
  const K = detail ? 2 : 4;
  const rows: number[][] = [];
  const center = (h: number) => vec.madd(axisBase, sp.n, h);
  for (let r = 0; r <= K; r++) {
    const t = r / K;
    const h = height * t;
    const shrink = 1 - 0.1 * t - 0.12 * Math.pow(t, 6);
    const row: number[] = [];
    for (let k = 0; k < N; k++) {
      const base = ring[k]!.p0;
      const rel = vec.sub(base, vec.madd(axisBase, sp.n, vec.dot(vec.sub(base, axisBase), sp.n)));
      const pt = vec.add(center(h + vec.dot(vec.sub(base, axisBase), sp.n) * (1 - t)), vec.scale(rel, shrink));
      const n = vec.norm(vec.add(vec.norm(rel), vec.scale(sp.n, t > 0.85 ? 0.8 : 0.05)));
      const isBand = h < 6.5;
      row.push(acc.add(pt, n, isBand ? cB : cA, w));
    }
    rows.push(row);
    if (r === 0 || Math.abs(height * t - 6.5) < height / K / 2) {
      // sharp color change at the band boundary
    }
  }
  // crown cap (slight dome)
  const capC = acc.add(center(height + 2.2), sp.n, cA, w);
  for (let r = 0; r < K; r++) for (let k = 0; k < N; k++) acc.quad(rows[r]![k]!, rows[r]![(k + 1) % N]!, rows[r + 1]![(k + 1) % N]!, rows[r + 1]![k]!);
  for (let k = 0; k < N; k++) acc.tri(capC, rows[K]![k]!, rows[K]![(k + 1) % N]!);
  // band: slightly raised strip at the base of the crown
  const band: number[][] = [];
  for (const [h, out] of [
    [0.4, 0.2],
    [1.2, 0.9],
    [5.4, 0.9],
    [6.2, 0.2],
  ] as const) {
    const row: number[] = [];
    for (let k = 0; k < N; k++) {
      const base = ring[k]!.p0;
      const rel = vec.sub(base, vec.madd(axisBase, sp.n, vec.dot(vec.sub(base, axisBase), sp.n)));
      const hh = vec.dot(vec.sub(base, axisBase), sp.n) + h;
      const pt = vec.add(center(hh), vec.scale(vec.norm(rel), vec.len(rel) * (1 - 0.1 * (h / height)) + out));
      row.push(acc.add(pt, vec.norm(rel), cB, w));
    }
    band.push(row);
  }
  for (let r = 0; r < band.length - 1; r++) for (let k = 0; k < N; k++) acc.quad(band[r]![k]!, band[r]![(k + 1) % N]!, band[r + 1]![(k + 1) % N]!, band[r + 1]![k]!);
  // brim: outward from the ring, drooping at the tip
  const brim = seat.brim!;
  const lv: [number, number, number][] = [
    [0, 0.6, 0],
    [brim.w * 0.55, 0.6, 0.3],
    [brim.w, 0.2, 1],
    [brim.w + 0.6, -0.9, 1],
    [brim.w, -1.6, 1],
    [brim.w * 0.55, -1.2, 0.3],
    [0, -1.2, 0],
  ];
  const brimRows: number[][] = [];
  for (const [r, dy, droopT] of lv) {
    const row: number[] = [];
    for (let k = 0; k < N; k++) {
      const base = ring[k]!.p0;
      const rel = vec.norm(vec.sub(base, vec.madd(axisBase, sp.n, vec.dot(vec.sub(base, axisBase), sp.n))));
      const pt = vec.add(vec.madd(base, rel, r - 0.5), vec.scale(sp.n, dy - brim.droop * droopT));
      const n = dy >= 0 ? vec.norm(vec.add(sp.n, vec.scale(rel, 0.15 * droopT))) : vec.scale(sp.n, -1);
      row.push(acc.add(pt, n, cA, w));
    }
    brimRows.push(row);
  }
  for (let r = 0; r < brimRows.length - 1; r++) for (let k = 0; k < N; k++) acc.quad(brimRows[r]![k]!, brimRows[r]![(k + 1) % N]!, brimRows[r + 1]![(k + 1) % N]!, brimRows[r + 1]![k]!);
  return center(height + 2.2)[1];
}

function buildBand(seat: Seat, hair: HairModel, cA: number, cB: number, detail: 0 | 1, acc: MeshAcc, bow: boolean): void {
  const bp = bandPlane(seat);
  const half = seat.bandHalf ?? 4;
  const s = seg("head");
  const w = rigid(B.head);
  // directions within the band plane: x and in-plane up
  const ex: V3 = [1, 0, 0];
  const ey = vec.norm(vec.cross(bp.n, ex));
  const N = detail ? 14 : 28;
  const pts: V3[] = [];
  const nrm: V3[] = [];
  const yMin = bandMinY();
  // angle range: the band's two ends stop at the height of the top of the ears
  const angAt = (a: number): { p: V3; n: V3 } => {
    const dir = vec.norm(vec.add(vec.scale(ex, Math.cos(a)), vec.scale(ey, Math.sin(a))));
    // intersection of an in-plane ray with the head surface (bisection)
    let lo = 0, hi = 120;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      const d = vec.sub(vec.madd(bp.q, dir, m), HEAD_CENTER);
      if (vec.len(d) < headRadius(vec.norm(d))) lo = m;
      else hi = m;
    }
    const q = vec.madd(bp.q, dir, (lo + hi) / 2);
    const [u, v] = headUV(q);
    const sf = surface(s, u, v);
    return { p: vec.madd(sf.p, sf.n, hair.thick(u, v, sf.p)), n: sf.n };
  };
  const cross = (lo: number, hi: number, rising: boolean) => {
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      const above = angAt(m).p[1] >= yMin;
      if (above === rising) hi = m;
      else lo = m;
    }
    return (lo + hi) / 2;
  };
  const a0 = cross(-0.6, Math.PI / 2, true);
  const a1 = cross(Math.PI / 2, Math.PI + 0.6, false);
  for (let i = 0; i <= N; i++) {
    const a = a0 + ((a1 - a0) * i) / N;
    const q = angAt(a);
    pts.push(q.p);
    nrm.push(q.n);
  }
  // strip: inner face resting on the surface, thickness 3, width 2*half (along the plane normal)
  const rows: number[][] = [[], [], [], []];
  for (let i = 0; i <= N; i++) {
    const p = pts[i]!, n = nrm[i]!;
    const side = bp.n;
    const prof: [number, number][] = [
      [-half, 0.2],
      [-half + 0.8, 3],
      [half - 0.8, 3],
      [half, 0.2],
    ];
    prof.forEach(([o, h], j) => {
      const q = vec.add(vec.madd(p, side, o), vec.scale(n, h));
      const nn = vec.norm(vec.add(vec.scale(n, h > 1 ? 1 : 0.3), vec.scale(side, o / half)));
      rows[j]!.push(acc.add(q, nn, cA, w));
    });
  }
  for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) acc.quad(rows[j]![i]!, rows[j]![i + 1]!, rows[j + 1]![i + 1]!, rows[j + 1]![i]!);
  if (bow) {
    // bow: two loops + knot on the upper left of the band
    const i = Math.round(N * 0.3);
    const p = pts[i]!, n = nrm[i]!;
    const c = vec.madd(p, n, 4.2);
    const t = vec.norm(vec.sub(pts[i + 1]!, pts[i - 1]!));
    const sd = vec.norm(vec.cross(t, n));
    ellipsoid(acc, c, [t, n, sd], [3, 2.6, 3], cB, w, 4, 8);
    for (const sg of [1, -1]) {
      const lc = vec.add(c, vec.scale(t, sg * 6.5));
      ellipsoid(acc, lc, [t, n, sd], [6, 2.4, 4.6], cB, w, detail ? 4 : 6, detail ? 6 : 10);
    }
  }
}

export { tube };
