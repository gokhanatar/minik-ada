/**
 * Beden vekili ölçü tablosu (docs/13 §3.2, `bodyTableVer: 1`). Tek doğruluk kaynağı:
 * bedenden üretilen her şey (iskelet, kabuklar, çerçeveler, aksesuarlar) bu tablodan türetilir.
 *
 * Birim: alt-birim (ab). 1 ab = 1/16 birim (U) = 1/256 m (docs/13 §3.1). Karakter boyu 308 ab
 * = 1,20 m. Eksenler: +y yukarı, +z karakterin baktığı yön, +x karakterin solu (S), -x sağı (D);
 * köken iki ayağın ortası, zemin düzlemi. Dinlenme pozu A-poz (kollar yataydan 45 derece aşağı).
 */

export const BODY_TABLE_VER = 1;
export const RIG_VERSION = 1;
/** 1 m = 256 ab; render metreye bu oranla iner. */
export const AB_PER_M = 256;
/** 1 U (K8 birimi) = 16 ab. */
export const AB_PER_U = 16;

export const BODY = {
  y: { ground: 0, ankle: 12, knee: 44, hip: 80, waist: 108, chest: 140, shoulder: 168, neckBase: 176, headBase: 184, headCenter: 246, top: 308 },
  head: {
    ax: 60,
    ay: 62,
    az: 56,
    /** Süperelipsoid üssü 24/10 = 2,4 (2 = elipsoid; büyüdükçe kutumsu). */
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
  /** A-poz kol açısı (yataydan aşağı). */
  restArmDeg: 45,
} as const;

/** Eklem sınırları (docs/13 §3.2), dinlenme pozuna göre değil anatomik sıfıra göre derece. */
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

/** Katman kalınlıkları ve bolluk aralıkları (docs/13 §3.3). */
export const LAYER = {
  /** L1 iç giysi */
  innerT: 1,
  /** L2 giysi (üst, alt, ayakkabı) */
  garmentT: 1,
  /** L3 dış giysi (ceket) */
  outerT: 2,
  /** L4 aksesuar */
  accessoryT: 2,
  easeTop: [0, 6],
  easeBottom: [0, 24],
  easeJacket: [0, 8],
  easeShoes: [0, 4],
  /** Ceket altındaki üst giysinin bolluğu bu değere sıkışır. */
  underJacketEase: 2,
  /** Uyluk iç yüzünde toplam ofset tavanı. */
  innerThighMax: 4,
  /** Kenar dudağı alt katmanın bu kadar üstünde biter. */
  lipGap: 0.25,
  /** Ten maskesi kenar örtüşmesi. */
  maskOverlap: 2,
} as const;

/** Saç-şapka kırpma sabitleri (docs/13 §3.7). */
export const HAIR_CLIP = { c: 3, g: 10, k: 0.25, puffMax: 5 } as const;

const e = BODY.head.expNum / BODY.head.expDen;
/** Kafa süperelipsoidi örtük üssü (2,4). */
export const HEAD_EXP = e;

/** Oran denetimi: kafa yüksekliği / boy (docs/13: 2,48 kafa, tolerans 0,05). */
export function headsTall(): number {
  return BODY.y.top / (2 * BODY.head.ay);
}
