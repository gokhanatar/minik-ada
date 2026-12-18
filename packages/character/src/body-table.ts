/**
 * Body proxy measurement table (docs/13 §3.2, `bodyTableVer: 1`). Single source of truth:
 * everything generated from the body (skeleton, shells, frames, accessories) derives from this table.
 *
 * Unit: sub-unit (ab). 1 ab = 1/16 unit (U) = 1/256 m (docs/13 §3.1). Character height 308 ab
 * = 1.20 m. Axes: +y up, +z the direction the character faces, +x the character's left (S), -x right (D);
 * origin is midway between the feet, on the ground plane. Rest pose is the A-pose (arms 45 degrees below horizontal).
 */

export const BODY_TABLE_VER = 1;
export const RIG_VERSION = 1;
/** 1 m = 256 ab; render converts to meters with this ratio. */
export const AB_PER_M = 256;
/** 1 U (K8 birimi) = 16 ab. */
export const AB_PER_U = 16;

export const BODY = {
  y: { ground: 0, ankle: 12, knee: 44, hip: 80, waist: 108, chest: 140, shoulder: 168, neckBase: 176, headBase: 184, headCenter: 246, top: 308 },
  head: {
    ax: 60,
    ay: 62,
    az: 56,
    /** Superellipsoid exponent 24/10 = 2.4 (2 = ellipsoid; larger is boxier). */
    expNum: 24,
    expDen: 10,
    eyeY: 240,
    eyeX: 22,
    noseBump: 3,
    earY: 238,
    earZ: -4,
    earR: 10,
    earT: 5,
    hairlineY: 276,
    napeY: 200,
    chinY: 196,
    browY: 252,
  },
  neck: { r: 14 },
  torso: {
    hip: [36, 28],
    waist: [32, 26],
    chest: [36, 28],
    shoulder: [34, 24],
  },
  shoulder: { jointX: 38, width: 98 },
  arm: { upperLen: 34, upperR0: 11, upperR1: 11, foreLen: 30, foreR0: 11, foreR1: 9 },
  wrist: { r: 9 },
  hand: { len: 22, r: 12, t: 9 },
  hip: { jointX: 20 },
  leg: { thighLen: 36, thighR0: 15, thighR1: 14, shinLen: 32, shinR0: 14, shinR1: 12, innerGap: 10 },
  ankle: { r: 12 },
  foot: { len: 40, heel: 12, toe: 28, w: 26, h: 12 },
  /** A-pose arm angle (down from horizontal). */
  restArmDeg: 45,
} as const;

/** Joint limits (docs/13 §3.2), in degrees relative to anatomical zero, not to the rest pose. */
export const JOINT_LIMITS = {
  elbowFlex: [0, 130],
  kneeFlex: [0, 125],
  shoulderRaise: [-30, 170],
  hipFlex: [-40, 110],
  spineFlex: [-20, 70],
  spineTwist: [-45, 45],
  headPitch: [-40, 45],
  headYaw: [-75, 75],
} as const;

/** Layer thicknesses and looseness ranges (docs/13 §3.3). */
export const LAYER = {
  /** L1 underwear */
  innerT: 1,
  /** L2 clothing (top, bottom, shoes) */
  garmentT: 1,
  /** L3 outerwear (jacket) */
  outerT: 2,
  /** L4 aksesuar */
  accessoryT: 2,
  easeTop: [0, 6],
  easeBottom: [0, 24],
  easeJacket: [0, 8],
  easeShoes: [0, 4],
  /** Looseness of the top worn under a jacket is compressed to this value. */
  underJacketEase: 2,
  /** Cap on the total offset on the inner thigh surface. */
  innerThighMax: 4,
  /** The edge lip ends this far above the layer beneath. */
  lipGap: 0.25,
  /** Skin mask edge overlap. */
  maskOverlap: 2,
} as const;

/** Hair-hat clipping constants (docs/13 §3.7). */
export const HAIR_CLIP = { c: 3, g: 10, k: 0.25, puffMax: 5 } as const;

const e = BODY.head.expNum / BODY.head.expDen;
/** Implicit exponent of the head superellipsoid (2.4). */
export const HEAD_EXP = e;

/** Proportion check: head height / body height (docs/13: 2.48 heads, tolerance 0.05). */
export function headsTall(): number {
  return BODY.y.top / (2 * BODY.head.ay);
}
