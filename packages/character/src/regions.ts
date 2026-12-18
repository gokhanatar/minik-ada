import { BODY } from "./body-table";
import { vec, type RV3 } from "./math";
import { seg, SEGMENTS, segGrid, type SegDef, type SegId } from "./segments";

/**
 * Coverage bit mask (docs/13 §3.6): 24 region bits, slot defaults and the slot x slot
 * conflict resolution matrix. A region bit is computed from a surface point's rest position.
 */

export const REGION_BITS = [
  "SCALP_TOP",
  "SCALP_BACK",
  "SCALP_SIDE",
  "FOREHEAD",
  "EYES",
  "NOSE_MOUTH",
  "CHIN",
  "EAR",
  "NECK",
  "SHOULDER",
  "CHEST",
  "BACK_UPPER",
  "BELLY",
  "BACK_LOWER",
  "HIP",
  "ARM_UPPER",
  "ARM_LOWER",
  "WRIST",
  "HAND",
  "LEG_UPPER",
  "LEG_LOWER",
  "ANKLE",
  "FOOT",
  "AURA",
] as const;
export type RegionName = (typeof REGION_BITS)[number];
export const RB: Readonly<Record<RegionName, number>> = Object.fromEntries(REGION_BITS.map((n, i) => [n, (1 << i) >>> 0])) as Record<RegionName, number>;

export function maskOf(...names: RegionName[]): number {
  let m = 0;
  for (const n of names) m = (m | RB[n]) >>> 0;
  return m;
}

export function maskNames(mask: number): RegionName[] {
  return REGION_BITS.filter((n) => (mask & RB[n]) !== 0);
}

const H = BODY.head;
const EAR_S: RV3 = [H.ax, H.earY, H.earZ];
const EAR_D: RV3 = [-H.ax, H.earY, H.earZ];

/** Region bit (single bit) of a segment surface point. */
export function regionAt(s: SegDef, u: number, v: number, p: RV3): number {
  const front = p[2] > 0;
  switch (s.kind) {
    case "head": {
      if (vec.dist(p, EAR_S) < 14 || vec.dist(p, EAR_D) < 14) return RB.EAR;
      if (u < 0.3) return RB.SCALP_TOP;
      const frontish = v > 0.3 && v < 0.7;
      if (frontish) {
        if (p[1] >= H.browY && p[1] < H.hairlineY + 8) return RB.FOREHEAD;
        if (p[1] >= 228 && p[1] < H.browY) return RB.EYES;
        if (p[1] >= 204 && p[1] < 228) return RB.NOSE_MOUTH;
        if (p[1] < 204) return RB.CHIN;
        return RB.SCALP_TOP;
      }
      if (u < 0.55 && Math.abs(p[0]) > Math.abs(p[2]) * 0.8) return RB.SCALP_SIDE;
      if (!front && u <= 0.8) return RB.SCALP_BACK;
      if (p[1] < 204) return RB.CHIN;
      return RB.SCALP_SIDE;
    }
    case "neck":
      return RB.NECK;
    case "torso": {
      const y = p[1];
      if (y >= 162) return RB.SHOULDER;
      if (y >= BODY.y.chest - 16) return front ? RB.CHEST : RB.BACK_UPPER;
      if (y >= BODY.y.hip + 8) return front ? RB.BELLY : RB.BACK_LOWER;
      return RB.HIP;
    }
    case "limb": {
      const a = s.axial(u);
      const t = a / s.length;
      if (s.id.startsWith("upperArm")) return t < 0.15 ? RB.SHOULDER : RB.ARM_UPPER;
      if (s.id.startsWith("foreArm")) return t < 0.8 ? RB.ARM_LOWER : RB.WRIST;
      if (s.id.startsWith("thigh")) return t < 0.25 ? RB.HIP : RB.LEG_UPPER;
      return t < 0.7 ? RB.LEG_LOWER : RB.ANKLE;
    }
    case "hand":
      return RB.HAND;
    case "foot":
      return RB.FOOT;
  }
}

/** Region samples (grid nodes); used to derive coverage masks. */
export interface RegionSample {
  readonly seg: SegId;
  readonly u: number;
  readonly v: number;
  readonly p: RV3;
  readonly bit: number;
}

export const REGION_SAMPLES: readonly RegionSample[] = (() => {
  const out: RegionSample[] = [];
  for (const s of SEGMENTS) {
    const g = segGrid(s, 0);
    for (let r = 0; r < g.rows.length; r++) {
      for (let c = 0; c < g.cols; c++) {
        const u = g.rows[r]!, v = c / g.cols;
        const p = s.point(u, v);
        out.push({ seg: s.id, u, v, p, bit: regionAt(s, u, v, p) });
      }
    }
  }
  return out;
})();

/**
 * Mask from the per-region ratio of the given samples satisfying a coverage predicate: the bit
 * is set if at least `frac` of the region is covered.
 */
export function maskFromCoverage(covers: (s: SegDef, u: number, v: number, p: RV3) => boolean, frac = 0.3): number {
  const tot = new Map<number, number>();
  const hit = new Map<number, number>();
  for (const q of REGION_SAMPLES) {
    tot.set(q.bit, (tot.get(q.bit) ?? 0) + 1);
    if (covers(seg(q.seg), q.u, q.v, q.p)) hit.set(q.bit, (hit.get(q.bit) ?? 0) + 1);
  }
  let m = 0;
  for (const [bit, n] of tot) if ((hit.get(bit) ?? 0) / n >= frac) m = (m | bit) >>> 0;
  return m;
}

// ---------------------------------------------------------------- slotlar

export const SLOTS = [
  "hair",
  "beard",
  "brow",
  "eyes",
  "face",
  "skin",
  "top",
  "jacket",
  "bottom",
  "shoes",
  "hat",
  "glasses",
  "earring",
  "necklace",
  "wrist",
  "bag",
  "mask",
  "back",
  "effect",
] as const;
export type Slot = (typeof SLOTS)[number];

/** Slot codes from docs/13 §3.6 (matrix rows/columns). */
export const SLOT_CODE: Readonly<Record<Slot, string>> = {
  skin: "TE",
  eyes: "GO",
  brow: "KA",
  face: "YD",
  beard: "SK",
  hair: "SA",
  top: "US",
  bottom: "AL",
  jacket: "CE",
  shoes: "AY",
  hat: "SP",
  glasses: "GZ",
  mask: "MA",
  earring: "KU",
  necklace: "KO",
  wrist: "BI",
  bag: "CA",
  back: "SI",
  effect: "EF",
};

/** Layer: 0 skin, 1 underwear, 2 clothing, 4 outerwear, 6 accessory (docs/47 §4.1.4). */
export type LayerCode = 0 | 1 | 2 | 4 | 6;

export interface SlotInfo {
  readonly layer: LayerCode;
  readonly required: boolean;
  /** On conflict, the lower-priority part adapts. */
  readonly priority: number;
  readonly fit: "shell" | "anchor" | "volume" | "texture" | "none";
}

export const SLOT_INFO: Readonly<Record<Slot, SlotInfo>> = {
  skin: { layer: 0, required: true, priority: 0, fit: "none" },
  eyes: { layer: 0, required: true, priority: 0, fit: "texture" },
  brow: { layer: 0, required: false, priority: 0, fit: "texture" },
  face: { layer: 0, required: false, priority: 0, fit: "texture" },
  beard: { layer: 1, required: false, priority: 2, fit: "volume" },
  hair: { layer: 6, required: false, priority: 1, fit: "volume" },
  top: { layer: 2, required: true, priority: 4, fit: "shell" },
  bottom: { layer: 2, required: true, priority: 4, fit: "shell" },
  jacket: { layer: 4, required: false, priority: 5, fit: "shell" },
  shoes: { layer: 2, required: false, priority: 4, fit: "shell" },
  hat: { layer: 6, required: false, priority: 7, fit: "anchor" },
  glasses: { layer: 6, required: false, priority: 8, fit: "anchor" },
  mask: { layer: 6, required: false, priority: 6, fit: "anchor" },
  earring: { layer: 6, required: false, priority: 3, fit: "anchor" },
  necklace: { layer: 6, required: false, priority: 3, fit: "anchor" },
  wrist: { layer: 6, required: false, priority: 3, fit: "anchor" },
  bag: { layer: 6, required: false, priority: 3, fit: "anchor" },
  back: { layer: 6, required: false, priority: 3, fit: "anchor" },
  effect: { layer: 6, required: false, priority: 0, fit: "anchor" },
};

/** Resolution actions (docs/13 §3.6). */
export type Action = "." | "M" | "K" | "I" | "G" | "Y" | "V" | "R" | "Y/K" | "K/I";

const ORDER = ["TE", "GO", "KA", "YD", "SK", "SA", "US", "AL", "CE", "AY", "SP", "GZ", "MA", "KU", "KO", "BI", "CA", "SI", "EF"] as const;
/** Upper triangle; row i, column j > i. Verbatim transcription of the docs/13 §3.6 table. */
const MATRIX_ROWS: Readonly<Record<string, string>> = {
  TE: ". . . M M M M M M M . M . . . . . .",
  GO: ". . . . . . . . . Y G . . . . . .",
  KA: ". . . . . . . . . G . . . . . .",
  YD: ". . . . . . . . G . . . . . .",
  SK: "V I . I . . . K . . . . . .",
  SA: "I . K/I . K I I I . . I I .",
  US: "Y/K Y . . . . . Y R Y Y .",
  AL: "Y V . . . . . . Y . .",
  CE: ". V . . G Y R Y Y .",
  AY: ". . . . . . . . .",
  SP: "Y . G . . . . Y",
  GZ: "Y . . . . . .",
  MA: ". . . . . .",
  KU: ". . . . .",
  KO: ". Y Y .",
  BI: ". . .",
  CA: "Y .",
  SI: ".",
};

const MATRIX: ReadonlyMap<string, Action> = (() => {
  const m = new Map<string, Action>();
  ORDER.forEach((row, i) => {
    const cells = (MATRIX_ROWS[row] ?? "").split(" ").filter(Boolean);
    cells.forEach((cell, k) => {
      const col = ORDER[i + 1 + k];
      if (!col) return;
      m.set(`${row}|${col}`, cell as Action);
      m.set(`${col}|${row}`, cell as Action);
    });
  });
  return m;
})();

export function conflictAction(a: Slot, b: Slot): Action {
  return MATRIX.get(`${SLOT_CODE[a]}|${SLOT_CODE[b]}`) ?? ".";
}

export { maskOf as regions };
export const ALL_SCALP = maskOf("SCALP_TOP", "SCALP_BACK", "SCALP_SIDE");
export { EAR_S, EAR_D };
