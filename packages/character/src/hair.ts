import { valueNoise3 } from "@minik/geo";
import { BODY, HAIR_CLIP, LAYER } from "./body-table";
import { buildPatch, ellipsoid, MeshAcc, tube } from "./builder";
import { clamp, lerp, smoothstep, vec, type RV3, type V3 } from "./math";
import { EAR_D, EAR_S } from "./regions";
import { HEAD_CENTER, headUV, seg, surface, torsoUAtY } from "./segments";
import { B, blend, rigid } from "./skeleton";
import { num, type PartDef } from "./types";
import type { OffsetField } from "./offset-field";

/**
 * Hair (docs/13 §3.7): thickness field H(u, v) on the head surface + top elements (bun, ponytail)
 * + for long hair a drape falling down the back. With a hat on, hair is clipped by the hat's inner
 * surface and compressed to thickness `c`, bulging below the seating line; in a glasses-temple corridor
 * hair bulges over the temple. The clipped variant is always produced by the same function (cache key: hair + seating class).
 */

export interface HairStyle {
  /** Top, side, nape thicknesses (ab). */
  readonly top: number;
  readonly side: number;
  readonly back: number;
  /** Thickness at the hairline edge. */
  readonly edge: number;
  /** Front hairline y (lower end of the bangs). */
  readonly front: number;
  readonly bangScallop: number;
  readonly bangCount: number;
  /** Temple / side hairline y. */
  readonly sideY: number;
  /** Nape hairline y. */
  readonly backY: number;
  readonly coverEars: boolean;
  /** Side part (-1..1; 0 none). */
  readonly part: number;
  /** Curly bump amplitude. */
  readonly curl: number;
  readonly bun: boolean;
  readonly ponytail: boolean;
  /** Ponytail braid: knots along the cross-section. */
  readonly braid: boolean;
  /** How far the long-hair drape falls below y.headBase (0 = none). */
  readonly flap: number;
}

export function hairStyleOf(part: PartDef): HairStyle {
  const p = part.fit.kind === "volume" ? (part.fit.params ?? {}) : {};
  return {
    top: num(p, "top", 6),
    side: num(p, "side", 4),
    back: num(p, "back", 5),
    edge: num(p, "edge", 2.5),
    front: num(p, "front", 272),
    bangScallop: num(p, "bangScallop", 0),
    bangCount: num(p, "bangCount", 3),
    sideY: num(p, "sideY", 238),
    backY: num(p, "backY", 200),
    coverEars: num(p, "coverEars", 0) === 1,
    part: num(p, "part", 0) / 10,
    curl: num(p, "curl", 0),
    bun: num(p, "bun", 0) === 1,
    ponytail: num(p, "ponytail", 0) === 1,
    braid: num(p, "braid", 0) === 1,
    flap: num(p, "flap", 0),
  };
}

const TAU = Math.PI * 2;
const H = BODY.head;

/** Hat seating definition (docs/13 §3.7). */
export interface Seat {
  readonly cls: "A" | "B" | "C" | "D" | "E";
  readonly depth: number;
  readonly tilt: number;
  /** Class A band plane (through the head center, normal front-to-back). */
  readonly bandTilt?: number;
  readonly bandHalf?: number;
  /** Class D brim info. */
  readonly brim?: { readonly w: number; readonly droop: number; readonly t: number };
}

export function seatPlane(seat: Seat): { q: V3; n: V3 } {
  const t = (seat.tilt * Math.PI) / 180;
  return { q: [0, BODY.y.top - seat.depth, 0], n: [0, Math.cos(t), Math.sin(t)] };
}

/** Class A band plane: passes through the head center, normal in the y-z plane. */
export function bandPlane(seat: Seat): { q: V3; n: V3 } {
  const a = ((seat.bandTilt ?? -18) * Math.PI) / 180;
  return { q: [0, HEAD_CENTER[1], 4], n: [0, Math.sin(a), Math.cos(a)] };
}

/** Glasses-temple corridor (rest paths). */
export interface Corridor {
  readonly path: readonly V3[];
  readonly clear: number;
  readonly half: number;
}

export interface HairModel {
  readonly style: HairStyle | null;
  /** Hairline field (>= 0 has hair). */
  field(u: number, v: number, p: RV3): number;
  /** Final clipped/pushed thickness H'(u, v). 0 if there is no hair. */
  thick(u: number, v: number, p: RV3): number;
  /** Raw (hatless) thickness. */
  rawThick(u: number, v: number, p: RV3): number;
  readonly seat: Seat | null;
}

function hairlineY(st: HairStyle, v: number): number {
  const c = Math.cos(TAU * v);
  const wF = Math.pow(Math.max(0, -c), 1.6);
  const wB = Math.pow(Math.max(0, c), 1.6);
  let y = st.sideY + (st.front - st.sideY) * wF + (st.backY - st.sideY) * wB;
  if (st.bangScallop > 0 && wF > 0.05) {
    const t = (v - 0.5) / 0.22;
    if (Math.abs(t) < 1) y += st.bangScallop * Math.abs(Math.sin(t * st.bangCount * Math.PI * 0.5)) * wF;
  }
  return y;
}

export function makeHairModel(part: PartDef | null, seat: Seat | null, corridors: readonly Corridor[]): HairModel {
  const st = part ? hairStyleOf(part) : null;
  const field = (u: number, v: number, p: RV3): number => {
    if (!st) return -1e9;
    let f = p[1] - hairlineY(st, v);
    if (!st.coverEars) f = Math.min(f, Math.min(vec.dist(p, EAR_S), vec.dist(p, EAR_D)) - (H.earR + 3.5));
    void u;
    return f;
  };
  const rawThick = (u: number, v: number, p: RV3): number => {
    if (!st) return 0;
    const f = field(u, v, p);
    if (f < -0.5) return 0;
    const d = vec.norm(vec.sub(p, HEAD_CENTER));
    const up = Math.max(0, d[1]);
    const back = Math.max(0, -d[2]);
    let base = st.side + (st.top - st.side) * Math.pow(up, 1.1) + (st.back - st.side) * back * (1 - up * 0.6);
    if (st.part !== 0) {
      // thin groove on the part line
      const px = d[0] - st.part * 0.35;
      base -= 1.6 * Math.exp(-(px * px) / 0.004) * Math.max(0, d[2] + 0.2) * up;
    }
    if (st.curl > 0) base += st.curl * (0.5 + 0.5 * valueNoise3(p[0] / 11, p[1] / 11, p[2] / 11, 7));
    return lerp(st.edge, base, smoothstep(0, 12, f));
  };
  const thick = (u: number, v: number, p: RV3): number => {
    let h = rawThick(u, v, p);
    if (h <= 0) return 0;
    if (seat) h = clipBySeat(seat, h, p);
    for (const cr of corridors) h = pushCorridor(cr, h, p);
    return h;
  };
  return { style: st, field, thick, rawThick, seat };
}

function bump(s: number): number {
  const g = HAIR_CLIP.g;
  return smoothstep(0, g * 0.45, s) * (1 - smoothstep(g * 0.45, g * 1.7, s));
}

/** Clipping against the hat (docs/13 §3.7 clipHair, steps 2-4). */
export function clipBySeat(seat: Seat, h: number, p: RV3): number {
  const { c, k, puffMax } = HAIR_CLIP;
  if (seat.cls === "A") {
    const bp = bandPlane(seat);
    const half = seat.bandHalf ?? 4;
    const dist = Math.abs(vec.dot(vec.sub(p, bp.q), bp.n)) - half;
    if (p[1] < bandMinY()) return h;
    const pressed = Math.max(c, h - 2);
    return lerp(pressed, h, smoothstep(0, 6, dist));
  }
  const sp = seatPlane(seat);
  const above = vec.dot(vec.sub(p, sp.q), sp.n);
  if (above >= 0) return c;
  const s = -above;
  const w = smoothstep(0, HAIR_CLIP.g, s);
  const puff = Math.min(puffMax, k * Math.max(0, h - c)) * bump(s);
  let out = lerp(c, h, w) + puff;
  if (seat.brim) {
    // clearance under the brim: hair cannot come closer than 0.5 ab to the brim's lower surface
    const lim = c + 2 + Math.max(0, s - seat.brim.t - 0.5) * (seat.brim.w / Math.max(1, seat.brim.droop));
    out = Math.min(out, lim);
  }
  return Math.max(c, out);
}

export const bandMinY = (): number => H.earY + H.earR + 6;

function pushCorridor(cr: Corridor, h: number, p: RV3): number {
  let best = Infinity;
  for (let i = 0; i + 1 < cr.path.length; i++) best = Math.min(best, segDist(p, cr.path[i]!, cr.path[i + 1]!));
  if (best > cr.half + 4) return h;
  const need = cr.clear * (1 - smoothstep(cr.half, cr.half + 4, best));
  return Math.max(h, need);
}

function segDist(p: RV3, a: RV3, b: RV3): number {
  const ab = vec.sub(b, a);
  const t = clamp(vec.dot(vec.sub(p, a), ab) / Math.max(1e-9, vec.dot(ab, ab)), 0, 1);
  return vec.dist(p, vec.madd(a, ab, t));
}

/** Fine head grid for the hair patch (for the hairline and bang waves). */
export function hairGrid(detail: 0 | 1): { rows: number[]; cols: number } {
  const R = detail ? 12 : 21;
  return { rows: Array.from({ length: R + 1 }, (_, i) => i / R), cols: detail ? 16 : 30 };
}

export interface HairBuildOpts {
  readonly color: number;
  readonly detail: 0 | 1;
  readonly field: OffsetField;
  /** Cell covered by the hat (hair is hidden). */
  readonly underHat: ((u: number, v: number, p: V3) => number) | null;
}

/** Hair shell + top elements + drape. */
export function buildHair(model: HairModel, o: HairBuildOpts, acc: MeshAcc): { relocated: boolean } {
  const st = model.style;
  if (!st) return { relocated: false };
  const s = seg("head");
  const grid = hairGrid(o.detail);
  const skipCell = o.underHat
    ? (r: number, c: number) => {
        const u0 = grid.rows[r]!, u1 = grid.rows[r + 1]!;
        for (const fu of [0, 0.5, 1]) {
          for (const fv of [0, 0.5, 1]) {
            const u = u0 + (u1 - u0) * fu, v = ((c + fv) / grid.cols) % 1;
            if (o.underHat!(u, v, s.point(u, v)) < LAYER.maskOverlap) return false;
          }
        }
        return true;
      }
    : undefined;
  buildPatch(
    {
      seg: s,
      rows: grid.rows,
      cols: grid.cols,
      field: (u, v, p) => model.field(u, v, p),
      offset: (u, v) => model.thick(u, v, s.point(u, v)),
      lip: () => LAYER.lipGap,
      color: () => o.color,
      ...(skipCell ? { skipCell } : {}),
      below: () => 0,
      tag: "hair",
    },
    acc,
  );
  let relocated = false;
  const hatCovers = (p: RV3, r: number) => {
    if (!model.seat || model.seat.cls === "A") return false;
    const sp = seatPlane(model.seat);
    return vec.dot(vec.sub(p, sp.q), sp.n) > -(r + 2);
  };
  if (st.bun) {
    const hi = surfaceAt(0.17, 0);
    const c0 = vec.madd(hi.p, hi.n, model.thick(0.17, 0, hi.p) + 9);
    if (hatCovers(c0, 15)) {
      relocated = true;
      const lo = surfaceAt(0.72, 0);
      const c1 = vec.madd(lo.p, lo.n, model.thick(0.72, 0, lo.p) + 6.5);
      ellipsoid(acc, c1, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [10.5, 9, 9], o.color, rigid(B.head), o.detail ? 6 : 8, o.detail ? 8 : 12);
    } else {
      const up = hi.n;
      const side: V3 = [1, 0, 0];
      const fwd = vec.norm(vec.cross(side, up));
      ellipsoid(acc, c0, [side, up, fwd], [14, 11.5, 14], o.color, rigid(B.head), o.detail ? 6 : 9, o.detail ? 8 : 14);
    }
  }
  if (st.ponytail) relocated = buildPonytail(model, o, acc, hatCovers, st.braid) || relocated;
  if (st.flap > 0) buildFlap(model, st, o, acc);
  return { relocated };
}

function surfaceAt(u: number, v: number): { p: V3; n: V3 } {
  return surface(seg("head"), u, v);
}

function buildPonytail(model: HairModel, o: HairBuildOpts, acc: MeshAcc, hatCovers: (p: RV3, r: number) => boolean, braid = false): boolean {
  let u = 0.42;
  let root = surfaceAt(u, 0);
  let relocated = false;
  if (hatCovers(root.p, 9)) {
    relocated = true;
    u = 0.7;
    root = surfaceAt(u, 0);
  }
  const h = model.thick(u, 0, root.p);
  const p0 = vec.madd(root.p, root.n, h + 1.5);
  const low = relocated;
  const ctrl: V3[] = [p0, vec.add(p0, [0, 1, -11]), vec.add(p0, [0, low ? -10 : -14, -19]), vec.add(p0, [0, low ? -26 : -42, -15])];
  const N = braid ? (o.detail ? 12 : 24) : o.detail ? 6 : 12;
  const pts: V3[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, s1 = 1 - t;
    const w0 = s1 * s1 * s1, w1 = 3 * s1 * s1 * t, w2 = 3 * s1 * t * t, w3 = t * t * t;
    pts.push([
      ctrl[0]![0] * w0 + ctrl[1]![0] * w1 + ctrl[2]![0] * w2 + ctrl[3]![0] * w3,
      ctrl[0]![1] * w0 + ctrl[1]![1] * w1 + ctrl[2]![1] * w2 + ctrl[3]![1] * w3,
      ctrl[0]![2] * w0 + ctrl[1]![2] * w1 + ctrl[2]![2] * w2 + ctrl[3]![2] * w3,
    ]);
  }
  const radius = (i: number) => {
    const t = i / N;
    if (braid) return (low ? 0.8 : 1) * (4.6 - 1.6 * t) * (0.78 + 0.22 * Math.abs(Math.cos(i * Math.PI * 0.5))) + 1;
    return (low ? 0.8 : 1) * (6 + 3.2 * Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1 - t * 0.3) - 4.2 * smoothstep(0.6, 1, t)) + 1;
  };
  const weight = (i: number) => {
    const t = i / N;
    if (t < 0.25) return rigid(B.head);
    if (t < 0.6) return blend(B.head, B.hair_a, smoothstep(0.25, 0.6, t));
    return blend(B.hair_a, B.hair_b, smoothstep(0.6, 1, t) * 0.8);
  };
  tube(acc, pts, radius, () => o.color, weight, { segs: o.detail ? 6 : 10, caps: true });
  // tie (hair band): dark ring at the root
  tube(acc, [vec.madd(p0, root.n, -0.5), vec.add(p0, [0, 0.4, -3.2])], () => 4.4, () => darkerHair(o.color), () => rigid(B.head), { segs: o.detail ? 6 : 10 });
  return relocated;
}

function darkerHair(ix: number): number {
  const cy = ix >> 4, cx = ix & 15;
  if (cx < 12 && cy < 3) return ix + 16;
  if (cx >= 12 && cy === 2) return ix + 16;
  return ix;
}

/** Long-hair drape: falls from the back of the head down the back; upper rows weighted to the head, lower rows to the chest. */
function buildFlap(model: HairModel, st: HairStyle, o: HairBuildOpts, acc: MeshAcc): void {
  const f = o.field;
  const cols = o.detail ? 6 : 10;
  const rowsN = o.detail ? 4 : 7;
  const thick = 5;
  const gap = 3.5;
  const yBot = BODY.y.headBase - st.flap;
  const uBot = torsoUAtY(yBot);
  const torso = seg("torso");
  const start = acc.count;
  const outer: number[][] = [];
  const inner: number[][] = [];
  const span = 0.17;
  for (let k = 0; k <= cols; k++) {
    const v = ((-span + (2 * span * k) / cols) % 1 + 1) % 1;
    // upper attachment: slightly inside the hair surface, y ~ 214
    const tUV = headUV([Math.sin(TAU * v) * 40, 214, -Math.cos(TAU * v) * 50]);
    const tp = surfaceAt(tUV[0], tUV[1]);
    const ht = Math.max(model.rawThick(tUV[0], tUV[1], tp.p), st.edge);
    const T0 = vec.madd(tp.p, tp.n, ht - 0.6);
    // bottom: effective back surface + clearance + thickness
    const tv = ((v - 0) * 1.05 + 1) % 1;
    const bs = surface(torso, uBot, tv);
    const g = f.top("torso", uBot, tv);
    const B1o = vec.madd(bs.p, bs.n, g + gap + thick);
    const ro: number[] = [], ri: number[] = [];
    for (let r = 0; r <= rowsN; r++) {
      const t = r / rowsN;
      // vertical drop and approach toward the back (cubic)
      const drop = lerp(T0[1], B1o[1], t);
      const zt = lerp(T0[2], B1o[2], Math.pow(t, 1.8));
      const xt = lerp(T0[0], B1o[0], t);
      const po: V3 = [xt, drop, zt - 1.5 * Math.sin(Math.PI * t)];
      // inward direction: horizontally toward the body
      const inward = vec.norm([-Math.sin(TAU * v) * 0.3, 0, Math.cos(TAU * v)]);
      const pi = vec.madd(po, inward, thick * (0.4 + 0.6 * t));
      const wHead = 1 - smoothstep(0.15, 0.7, t);
      const w = blend(B.chest, B.head, wHead);
      const n = vec.norm([Math.sin(TAU * v) * 0.6, 0.1, -Math.cos(TAU * v)]);
      ro.push(acc.add(po, n, o.color, w));
      ri.push(acc.add(pi, vec.scale(n, -1), o.color, w));
    }
    outer.push(ro);
    inner.push(ri);
  }
  for (let k = 0; k < cols; k++) {
    for (let r = 0; r < rowsN; r++) {
      acc.quad(outer[k]![r]!, outer[k + 1]![r]!, outer[k + 1]![r + 1]!, outer[k]![r + 1]!);
      acc.quad(inner[k]![r]!, inner[k + 1]![r]!, inner[k + 1]![r + 1]!, inner[k]![r + 1]!);
    }
    // alt kenar
    acc.quad(outer[k]![rowsN]!, outer[k + 1]![rowsN]!, inner[k + 1]![rowsN]!, inner[k]![rowsN]!);
  }
  for (const k of [0, cols]) for (let r = 0; r < rowsN; r++) acc.quad(outer[k]![r]!, outer[k]![r + 1]!, inner[k]![r + 1]!, inner[k]![r]!);
  acc.smoothNormals(start);
}
