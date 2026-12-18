import { BODY, HEAD_EXP } from "./body-table";
import { clamp, smoothstep, spow, vec, type RV3, type V3 } from "./math";
import { ARM_DIR_S, B, blend, JOINTS, rigid, type Weight2 } from "./skeleton";

/**
 * Body proxy segments (docs/13 §3.2): each segment is a parametric surface addressed by (u, v).
 * u runs 0..1 along the axis (on the head the polar angle: 0 top, 1 base; on the torso 0 bottom, 1 top), v runs
 * 0..1 around the circumference. On the torso, neck and head v = 0 is the back midline, 0.25 left (+x), 0.5 the front midline;
 * on limbs v = 0 back, 0.25 outer side, 0.5 front. Since layers take the weights of the same address, they
 * bend together under linear blend skinning (docs/13 §3.8).
 */

export const SEGS = [
  "head",
  "neck",
  "torso",
  "upperArm_S",
  "upperArm_D",
  "foreArm_S",
  "foreArm_D",
  "hand_S",
  "hand_D",
  "thigh_S",
  "thigh_D",
  "shin_S",
  "shin_D",
  "foot_S",
  "foot_D",
] as const;
export type SegId = (typeof SEGS)[number];
export const SEG_INDEX: Readonly<Record<SegId, number>> = Object.fromEntries(SEGS.map((s, i) => [s, i])) as Record<SegId, number>;

export type SegKind = "head" | "neck" | "torso" | "limb" | "hand" | "foot";

export interface SegDef {
  readonly id: SegId;
  readonly kind: SegKind;
  /** 1 = left (S), -1 = right (D), 0 = center. */
  readonly side: 1 | -1 | 0;
  /** Number of circumferential columns (v wraps). */
  readonly cols: number;
  /** Row u values (increasing). */
  readonly rows: readonly number[];
  readonly poleStart: boolean;
  readonly poleEnd: boolean;
  /** Rest surface point (ab). */
  point(u: number, v: number): V3;
  /** Axis point (for checking the outward normal direction). */
  axisPoint(u: number): V3;
  /** Coordinate along the axis (ab): distance from the joint on a limb, y on torso/neck/head, z on the foot. */
  axial(u: number): number;
  /** Analytic skin weight. */
  weight(u: number, v: number, p: RV3): Weight2;
  /** Axis length (limb) or 0. */
  readonly length: number;
  /** Start joint and direction, if a limb. */
  readonly joint?: RV3;
  readonly dir?: RV3;
}

// ---------------------------------------------------------------- helpers

/** Uniform Catmull-Rom over a key array (index-parameterized). */
function crKeys(keys: readonly (readonly number[])[], t: number, comp: number): number {
  const n = keys.length;
  const tt = clamp(t, 0, n - 1);
  const i = Math.min(n - 2, Math.floor(tt));
  const f = tt - i;
  const k = (j: number) => keys[clamp(j, 0, n - 1)]![comp]!;
  const p0 = k(i - 1), p1 = k(i), p2 = k(i + 1), p3 = k(i + 2);
  const f2 = f * f, f3 = f2 * f;
  return 0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 + (-p0 + 3 * p1 - 3 * p2 + p3) * f3);
}

const TAU = Math.PI * 2;
const mirrorX = (p: RV3): V3 => [-p[0], p[1], p[2]];

// ---------------------------------------------------------------- torso

/** Torso profile [y, halfWidth x, halfDepth z, center z]. Includes the measurement table keys. */
const T = BODY.torso;
const TORSO_KEYS: readonly (readonly number[])[] = [
  [62, 0, 0, 0],
  [66.5, 24, 18.5, 0],
  [71, 31.2, 24.2, 0],
  [BODY.y.hip, T.hip[0], T.hip[1], 0],
  [94, 34.4, 27.2, 0.8],
  [BODY.y.waist, T.waist[0], T.waist[1], 1.2],
  [124, 34, 27, 1],
  [BODY.y.chest, T.chest[0], T.chest[1], 0],
  [155, 35.6, 26.8, 0],
  [BODY.y.shoulder, T.shoulder[0], T.shoulder[1], 0],
  [172, 33, 22.5, 0],
  [175.5, 29, 19.5, 0],
  [178.5, 21, 16, 0],
  [180.3, 12, 12, 0],
  [181, 0, 0, 0],
];
const TORSO_N = 2.25;
const TK = TORSO_KEYS.length - 1;
const torsoRows = (() => {
  const ts: number[] = [];
  for (let i = 0; i <= TK; i++) {
    ts.push(i);
    if (i === 3 || i === 5) ts.push(i + 0.5);
  }
  return ts.map((t) => t / TK);
})();

export function torsoRing(u: number): { y: number; a: number; b: number; zc: number } {
  const t = u * TK;
  return { y: crKeys(TORSO_KEYS, t, 0), a: Math.max(0, crKeys(TORSO_KEYS, t, 1)), b: Math.max(0, crKeys(TORSO_KEYS, t, 2)), zc: crKeys(TORSO_KEYS, t, 3) };
}

/** Torso u for a given y (bisection; y(u) increases monotonically). */
export function torsoUAtY(y: number): number {
  let lo = 0, hi = 1;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (torsoRing(m).y < y) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

function torsoWeight(y: number): Weight2 {
  if (y < BODY.y.waist - 10) return rigid(B.hips);
  if (y < BODY.y.waist + 10) return blend(B.hips, B.spine, smoothstep(BODY.y.waist - 10, BODY.y.waist + 10, y));
  if (y < BODY.y.chest - 10) return rigid(B.spine);
  if (y < BODY.y.chest + 10) return blend(B.spine, B.chest, smoothstep(BODY.y.chest - 10, BODY.y.chest + 10, y));
  return rigid(B.chest);
}

const torso: SegDef = {
  id: "torso",
  kind: "torso",
  side: 0,
  cols: 16,
  rows: torsoRows,
  poleStart: true,
  poleEnd: true,
  length: 0,
  point(u, v) {
    const r = torsoRing(u);
    const ph = v * TAU;
    const e = 2 / TORSO_N;
    return [r.a * spow(Math.sin(ph), e), r.y, r.zc - r.b * spow(Math.cos(ph), e)];
  },
  axisPoint(u) {
    const r = torsoRing(u);
    return [0, r.y, r.zc];
  },
  axial: (u) => torsoRing(u).y,
  weight: (_u, _v, p) => torsoWeight(p[1]),
};

// ---------------------------------------------------------------- boyun

const NECK_Y0 = 168;
const NECK_Y1 = 196;
const neck: SegDef = {
  id: "neck",
  kind: "neck",
  side: 0,
  cols: 10,
  rows: [168, 174, 179, 182, 186, 196].map((y) => (y - NECK_Y0) / (NECK_Y1 - NECK_Y0)),
  poleStart: false,
  poleEnd: false,
  length: 0,
  point(u, v) {
    const y = NECK_Y0 + u * (NECK_Y1 - NECK_Y0);
    const ph = v * TAU;
    return [BODY.neck.r * Math.sin(ph), y, -BODY.neck.r * Math.cos(ph)];
  },
  axisPoint: (u) => [0, NECK_Y0 + u * (NECK_Y1 - NECK_Y0), 0],
  axial: (u) => NECK_Y0 + u * (NECK_Y1 - NECK_Y0),
  weight(_u, _v, p) {
    const y = p[1];
    if (y < BODY.y.neckBase + 4) return blend(B.chest, B.neck, smoothstep(BODY.y.neckBase - 4, BODY.y.neckBase + 4, y));
    return blend(B.neck, B.head, smoothstep(BODY.y.headBase - 4, BODY.y.headBase + 4, y));
  },
};

// ---------------------------------------------------------------- kafa

const HE = 2 / HEAD_EXP;
export function headPoint(u: number, v: number): V3 {
  const th = Math.PI * u;
  const ph = v * TAU;
  const rho = spow(Math.sin(th), HE);
  const H = BODY.head;
  return [H.ax * rho * spow(Math.sin(ph), HE), BODY.y.headCenter + H.ay * spow(Math.cos(th), HE), -H.az * rho * spow(Math.cos(ph), HE)];
}

/** Radial distance from the head center to the surface along a direction (superellipsoid). */
export function headRadius(dir: RV3): number {
  const H = BODY.head;
  const n = HEAD_EXP;
  const s = Math.pow(Math.abs(dir[0]) / H.ax, n) + Math.pow(Math.abs(dir[1]) / H.ay, n) + Math.pow(Math.abs(dir[2]) / H.az, n);
  return s > 0 ? Math.pow(s, -1 / n) : 0;
}

export const HEAD_CENTER: RV3 = [0, BODY.y.headCenter, 0];

/** (u, v) address of a point on the head surface (via radial projection). */
export function headUV(p: RV3): [number, number] {
  const H = BODY.head;
  const d = vec.sub(p, HEAD_CENTER);
  // invert the superellipsoid parameter: cos(th)^HE = y/ay  ...
  const r = headRadius(vec.norm(d));
  const q = vec.scale(vec.norm(d), r);
  const cy = clamp(q[1] / H.ay, -1, 1);
  const th = Math.acos(spow(cy, 1 / HE));
  const rho = spow(Math.sin(th), HE);
  if (rho < 1e-9) return [th / Math.PI, 0.5];
  const sx = clamp(q[0] / (H.ax * rho), -1, 1);
  const cz = clamp(-q[2] / (H.az * rho), -1, 1);
  const ph = Math.atan2(spow(sx, 1 / HE), spow(cz, 1 / HE));
  return [th / Math.PI, ((ph / TAU) % 1 + 1) % 1];
}

const head: SegDef = {
  id: "head",
  kind: "head",
  side: 0,
  cols: 22,
  rows: Array.from({ length: 15 }, (_, i) => i / 14),
  poleStart: true,
  poleEnd: true,
  length: 0,
  point: headPoint,
  axisPoint: () => [HEAD_CENTER[0], HEAD_CENTER[1], HEAD_CENTER[2]],
  axial: (u) => headPoint(u, 0)[1],
  weight(_u, _v, p) {
    const y = p[1];
    if (y >= BODY.y.headBase + 4) return rigid(B.head);
    return blend(B.neck, B.head, smoothstep(BODY.y.headBase - 4, BODY.y.headBase + 4, y));
  },
};

// ---------------------------------------------------------------- uzuvlar

interface LimbSpec {
  id: SegId;
  side: 1 | -1;
  joint: RV3;
  dir: RV3;
  len: number;
  r0: number;
  r1: number;
  weight: (a: number) => Weight2;
}

const CAP_ANGLES = [0, 45, 90];

function limbParam(len: number, r0: number, r1: number) {
  const c0 = (r0 * Math.PI) / 2, c1 = (r1 * Math.PI) / 2;
  const total = c0 + len + c1;
  const uA = c0 / total, uB = (c0 + len) / total;
  const at = (u: number): { a: number; rho: number } => {
    if (u <= uA) {
      const th = (u / uA) * (Math.PI / 2);
      return { a: -r0 * Math.cos(th), rho: r0 * Math.sin(th) };
    }
    if (u >= uB) {
      const th = ((1 - u) / (1 - uB)) * (Math.PI / 2);
      return { a: len + r1 * Math.cos(th), rho: r1 * Math.sin(th) };
    }
    const a = ((u - uA) / (uB - uA)) * len;
    return { a, rho: r0 + (r1 - r0) * (a / len) };
  };
  const rows: number[] = [];
  for (const d of CAP_ANGLES) rows.push((uA * d) / 90);
  rows.push(uA + (uB - uA) / 3, uA + ((uB - uA) * 2) / 3);
  for (const d of [...CAP_ANGLES].reverse()) rows.push(1 - ((1 - uB) * d) / 90);
  return { at, rows, uA, uB };
}

function limbFrame(dir: RV3, side: 1 | -1): { back: V3; lat: V3 } {
  const back: V3 = [0, 0, -1];
  const dirS: V3 = side === 1 ? [dir[0], dir[1], dir[2]] : mirrorX(dir);
  const latS = vec.norm(vec.cross(dirS, back));
  return { back, lat: side === 1 ? latS : mirrorX(latS) };
}

function makeLimb(s: LimbSpec): SegDef {
  const P = limbParam(s.len, s.r0, s.r1);
  const { back, lat } = limbFrame(s.dir, s.side);
  return {
    id: s.id,
    kind: "limb",
    side: s.side,
    cols: 10,
    rows: P.rows,
    poleStart: true,
    poleEnd: true,
    length: s.len,
    joint: s.joint,
    dir: s.dir,
    point(u, v) {
      const { a, rho } = P.at(u);
      const ph = v * TAU;
      const c = Math.cos(ph) * rho, sn = Math.sin(ph) * rho;
      return [
        s.joint[0] + s.dir[0] * a + back[0] * c + lat[0] * sn,
        s.joint[1] + s.dir[1] * a + back[1] * c + lat[1] * sn,
        s.joint[2] + s.dir[2] * a + back[2] * c + lat[2] * sn,
      ];
    },
    axisPoint(u) {
      const { a } = P.at(u);
      return vec.madd(s.joint, s.dir, a);
    },
    axial: (u) => P.at(u).a,
    weight: (u) => s.weight(P.at(u).a),
  };
}

/** Limb weight: smoothstep bands with the parent at the start and the child at the end (bands do not overlap). */
function limbW(parent: number, own: number, child: number | null, len: number, band0: number, band1: number) {
  return (a: number): Weight2 => {
    if (a < band0) return blend(parent, own, smoothstep(-band0, band0, a));
    if (child !== null && a > len - band1) return blend(own, child, smoothstep(len - band1, len + band1, a));
    return rigid(own);
  };
}

const A = BODY.arm;
const L = BODY.leg;
const armDir = (side: 1 | -1): RV3 => (side === 1 ? ARM_DIR_S : mirrorX(ARM_DIR_S));
const legDir: RV3 = [0, -1, 0];

function arms(side: 1 | -1): SegDef[] {
  const j = side === 1 ? JOINTS.arm_S : JOINTS.arm_D;
  const S = side === 1 ? "S" : "D";
  const clav = side === 1 ? B.clav_S : B.clav_D;
  const up = side === 1 ? B.upperArm_S : B.upperArm_D;
  const fo = side === 1 ? B.foreArm_S : B.foreArm_D;
  const ha = side === 1 ? B.hand_S : B.hand_D;
  return [
    makeLimb({ id: `upperArm_${S}` as SegId, side, joint: j.shoulder, dir: armDir(side), len: A.upperLen, r0: A.upperR0, r1: A.upperR1, weight: limbW(clav, up, fo, A.upperLen, 14, 10) }),
    makeLimb({ id: `foreArm_${S}` as SegId, side, joint: j.elbow, dir: armDir(side), len: A.foreLen, r0: A.foreR0, r1: A.foreR1, weight: limbW(up, fo, ha, A.foreLen, 10, 10) }),
  ];
}

function legs(side: 1 | -1): SegDef[] {
  const S = side === 1 ? "S" : "D";
  const x = side * BODY.hip.jointX;
  const th = side === 1 ? B.thigh_S : B.thigh_D;
  const sh = side === 1 ? B.shin_S : B.shin_D;
  const ft = side === 1 ? B.foot_S : B.foot_D;
  return [
    makeLimb({ id: `thigh_${S}` as SegId, side, joint: [x, BODY.y.hip, 0], dir: legDir, len: L.thighLen, r0: L.thighR0, r1: L.thighR1, weight: limbW(B.hips, th, sh, L.thighLen, 12, 10) }),
    makeLimb({ id: `shin_${S}` as SegId, side, joint: [x, BODY.y.knee, 0], dir: legDir, len: L.shinLen, r0: L.shinR0, r1: L.shinR1, weight: limbW(th, sh, ft, L.shinLen, 10, 10) }),
  ];
}

// ---------------------------------------------------------------- el ("eldiven el")

/** [a, halfWidth (front-back), halfThickness (side)] */
const HAND_KEYS: readonly (readonly number[])[] = [
  [-6, 0, 0],
  [-4.2, 5.4, 4.6],
  [-1, 8, 6.6],
  [4, 11, 8.4],
  [10, 12, 9],
  [15.5, 11.5, 8.6],
  [19.5, 9.4, 7.2],
  [22.3, 5.6, 4.6],
  [23.8, 0, 0],
];
const HK = HAND_KEYS.length - 1;

function makeHand(side: 1 | -1): SegDef {
  const j = side === 1 ? JOINTS.arm_S.wrist : JOINTS.arm_D.wrist;
  const dir = armDir(side);
  const { back, lat } = limbFrame(dir, side);
  const fo = side === 1 ? B.foreArm_S : B.foreArm_D;
  const ha = side === 1 ? B.hand_S : B.hand_D;
  const at = (u: number) => {
    const t = u * HK;
    return { a: crKeys(HAND_KEYS, t, 0), w: Math.max(0, crKeys(HAND_KEYS, t, 1)), th: Math.max(0, crKeys(HAND_KEYS, t, 2)) };
  };
  const rows: number[] = [];
  for (let i = 0; i <= HK; i++) rows.push(i / HK);
  return {
    id: side === 1 ? "hand_S" : "hand_D",
    kind: "hand",
    side,
    cols: 8,
    rows,
    poleStart: true,
    poleEnd: true,
    length: BODY.hand.len,
    joint: j,
    dir,
    point(u, v) {
      const { a, w, th } = at(u);
      const ph = v * TAU;
      const c = Math.cos(ph) * w, sn = Math.sin(ph) * th;
      return [j[0] + dir[0] * a + back[0] * c + lat[0] * sn, j[1] + dir[1] * a + back[1] * c + lat[1] * sn, j[2] + dir[2] * a + back[2] * c + lat[2] * sn];
    },
    axisPoint: (u) => vec.madd(j, dir, at(u).a),
    axial: (u) => at(u).a,
    weight: (u) => {
      const a = at(u).a;
      return a < 8 ? blend(fo, ha, smoothstep(-8, 8, a)) : rigid(ha);
    },
  };
}

// ---------------------------------------------------------------- ayak

/** [z, halfWidth, top y, bottom y] */
const FOOT_KEYS: readonly (readonly number[])[] = [
  [-13, 0, 6.5, 6.5],
  [-11.6, 6.5, 10.5, 1.0],
  [-8.5, 9.5, 12.5, 0],
  [-2, 11.5, 14.5, 0],
  [6, 12.5, 12.5, 0],
  [14, 13, 10.8, 0],
  [20, 12.5, 9.8, 0],
  [24.6, 10.5, 9, 0.6],
  [27.4, 6.5, 7.5, 1.8],
  [28.6, 0, 5, 5],
];
const FK = FOOT_KEYS.length - 1;

export function footRing(u: number): { z: number; hw: number; top: number; bot: number } {
  const t = u * FK;
  return { z: crKeys(FOOT_KEYS, t, 0), hw: Math.max(0, crKeys(FOOT_KEYS, t, 1)), top: crKeys(FOOT_KEYS, t, 2), bot: Math.max(0, crKeys(FOOT_KEYS, t, 3)) };
}

function makeFoot(side: 1 | -1): SegDef {
  const cx = side * BODY.hip.jointX;
  const sh = side === 1 ? B.shin_S : B.shin_D;
  const ft = side === 1 ? B.foot_S : B.foot_D;
  const rows: number[] = [];
  for (let i = 0; i <= FK; i++) rows.push(i / FK);
  return {
    id: side === 1 ? "foot_S" : "foot_D",
    kind: "foot",
    side,
    cols: 8,
    rows,
    poleStart: true,
    poleEnd: true,
    length: BODY.foot.len,
    point(u, v) {
      const r = footRing(u);
      const ph = v * TAU;
      const mid = (r.top + r.bot) / 2, half = (r.top - r.bot) / 2;
      // v = 0 top, 0.25 outer side
      return [cx + side * r.hw * spow(Math.sin(ph), 0.7), mid + half * spow(Math.cos(ph), 0.55), r.z];
    },
    axisPoint(u) {
      const r = footRing(u);
      return [cx, (r.top + r.bot) / 2, r.z];
    },
    axial: (u) => footRing(u).z,
    weight: (_u, _v, p) => blend(ft, sh, smoothstep(10, 18, p[1]) * (1 - smoothstep(8, 14, Math.abs(p[2])))),
  };
}

// ---------------------------------------------------------------- registry

export const SEGMENTS: readonly SegDef[] = (() => {
  const list: SegDef[] = [head, neck, torso, ...arms(1), ...arms(-1), makeHand(1), makeHand(-1), ...legs(1), ...legs(-1), makeFoot(1), makeFoot(-1)];
  const byId = new Map(list.map((s) => [s.id, s]));
  return SEGS.map((id) => byId.get(id)!);
})();

export const seg = (id: SegId): SegDef => SEGMENTS[SEG_INDEX[id]]!;

const POLE_EPS = 1e-4;

/** Surface point + outward unit normal (finite differences; axis direction at the poles). */
export function surface(s: SegDef, u: number, v: number): { p: V3; n: V3 } {
  const p = s.point(u, v);
  const du = 1e-4, dv = 1e-4;
  const u0 = Math.max(0, u - du), u1 = Math.min(1, u + du);
  const pu = vec.sub(s.point(u1, v), s.point(u0, v));
  const pv = vec.sub(s.point(u, v + dv), s.point(u, v - dv));
  let n = vec.cross(pu, pv);
  const ln = vec.len(n);
  if (ln < 1e-10 || (s.poleStart && u < POLE_EPS) || (s.poleEnd && u > 1 - POLE_EPS)) {
    // pole: outward along the axis
    const a = s.axisPoint(Math.min(1, Math.max(0, u)));
    const inner = s.axisPoint(u < 0.5 ? Math.min(1, u + 0.02) : Math.max(0, u - 0.02));
    n = vec.sub(a, inner);
    if (vec.len(n) < 1e-9) n = vec.sub(p, s.axisPoint(0.5));
    return { p, n: vec.norm(n) };
  }
  n = vec.scale(n, 1 / ln);
  const out = vec.sub(p, s.axisPoint(u));
  if (vec.dot(n, out) < 0) n = vec.scale(n, -1);
  return { p, n };
}

/** Row x column grid of the segment (detail 1: half resolution). */
export function segGrid(s: SegDef, detail: 0 | 1 = 0): { rows: number[]; cols: number } {
  if (detail === 0) return { rows: [...s.rows], cols: s.cols };
  const rows = s.rows.filter((_, i) => i % 2 === 0 || i === s.rows.length - 1);
  return { rows, cols: Math.max(6, Math.round(s.cols / 2)) };
}
