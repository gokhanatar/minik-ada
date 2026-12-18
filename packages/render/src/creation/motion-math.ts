import type { FlatMotion } from "@minik/core";
import { mulMatrix, trsMatrix } from "./instances";

/**
 * Animate animation math (docs/14 §3.9; pure, no Babylon). Each behavior produces a matrix in node-local
 * space: `anim` is applied in the node's own coordinates, then the node (position + yaw), then the
 * instance matrix. Time derives from the game clock (never enters the save). Row-vector layout (`instances.ts`).
 */

const DEG = Math.PI / 180;
const M_PER_U = 1 / 16;
const TAU = Math.PI * 2;

/** speed / amp 1..3 -> table value (docs/14 §3.9). */
const SPIN_DPS = [20, 60, 180] as const;
const SWAY_DEG = [5, 15, 30] as const;
const SWAY_HZ = [0.25, 0.5, 1] as const;
const BOUNCE_U = [2, 4, 8] as const;
const BOUNCE_HZ = [0.5, 1, 2] as const;
const BLINK_HZ = [0.5, 0.75, 1] as const;
const TOGGLE_DEG = [60, 90, 120] as const;
/** Reduced motion: spin and sway speed at 1/4 (docs/14 §3.9). */
export const REDUCED_SLOW = 0.25;
/** Open/close transition 0.3 s. */
export const TOGGLE_SECONDS = 0.3;

const at = <T>(table: readonly T[], v: number): T => table[Math.min(table.length, Math.max(1, Math.trunc(v))) - 1]!;

export interface NodeFrame {
  /** Node pivot (m, relative to the creation pivot) and yaw (degrees). */
  pos: readonly [number, number, number];
  yaw: number;
  /** Node local box: [center x, base y, center z, mid y] (m). */
  pivot: readonly [number, number, number, number];
  /** Hinge: [x, z] (m). */
  hinge: readonly [number, number];
}

const ident = (m: Float32Array, o: number): void => {
  m.fill(0, o, o + 16);
  m[o] = m[o + 5] = m[o + 10] = m[o + 15] = 1;
};

export function rotYAbout(m: Float32Array, o: number, deg: number, px: number, pz: number): void {
  const c = Math.cos(deg * DEG);
  const s = Math.sin(deg * DEG);
  ident(m, o);
  m[o] = c;
  m[o + 2] = -s;
  m[o + 8] = s;
  m[o + 10] = c;
  m[o + 12] = px - px * c - pz * s;
  m[o + 14] = pz + px * s - pz * c;
}

export function rotZAbout(m: Float32Array, o: number, deg: number, px: number, py: number): void {
  const c = Math.cos(deg * DEG);
  const s = Math.sin(deg * DEG);
  ident(m, o);
  m[o] = c;
  m[o + 1] = s;
  m[o + 4] = -s;
  m[o + 5] = c;
  m[o + 12] = px - px * c + py * s;
  m[o + 13] = py - px * s - py * c;
}

export function scaleAbout(m: Float32Array, o: number, k: number, cx: number, cy: number, cz: number): void {
  ident(m, o);
  m[o] = m[o + 5] = m[o + 10] = k;
  m[o + 12] = cx * (1 - k);
  m[o + 13] = cy * (1 - k);
  m[o + 14] = cz * (1 - k);
}

const T_A = new Float32Array(16);
const T_B = new Float32Array(16);
const T_C = new Float32Array(16);

/** Behavior matrix (node-local). `open` is the 0..1 open/close state. Returns false if it stays still. */
export function motionMatrix(out: Float32Array, o: number, motion: FlatMotion, f: NodeFrame, t: number, open: number, reduced: boolean): boolean {
  const [cx, base, cz, mid] = f.pivot;
  switch (motion.kind) {
    case "spin": {
      const dps = at(SPIN_DPS, motion.speed) * (reduced ? REDUCED_SLOW : 1);
      rotYAbout(out, o, (t * dps) % 360, cx, cz);
      return true;
    }
    case "sway": {
      const amp = at(SWAY_DEG, motion.amp) * (reduced ? 0.5 : 1);
      const hz = at(SWAY_HZ, motion.speed) * (reduced ? REDUCED_SLOW : 1);
      rotZAbout(out, o, Math.sin(t * hz * TAU) * amp, cx, base);
      return true;
    }
    case "bounce": {
      if (reduced) return false;
      const h = at(BOUNCE_U, motion.amp) * M_PER_U;
      ident(out, o);
      out[o + 13] = Math.abs(Math.sin(t * at(BOUNCE_HZ, motion.speed) * Math.PI)) * h;
      return true;
    }
    case "blink": {
      if (reduced) return false;
      // Pulse: between 0.5 Hz and 1 Hz; upper limit 1 Hz for photosensitivity.
      const k = 0.5 + 0.5 * Math.sin(t * at(BLINK_HZ, motion.speed) * TAU);
      scaleAbout(out, o, Math.max(0.001, k * k * (3 - 2 * k)), cx, mid, cz);
      return true;
    }
    case "toggle": {
      if (open <= 0) return false;
      rotYAbout(out, o, open * at(TOGGLE_DEG, motion.amp), f.hinge[0], f.hinge[1]);
      return true;
    }
  }
}

/**
 * Node matrix: behaviors (at most 2) are multiplied, then the node position/yaw. `openOf` is the
 * 0..1 state of the tap behavior. If no behavior is active, only the node matrix is written.
 */
export function nodeMatrix(out: Float32Array, o: number, motions: readonly FlatMotion[], f: NodeFrame, t: number, open: number, reduced: boolean): boolean {
  trsMatrix(T_C, 0, f.pos, f.yaw);
  let any = false;
  ident(T_A, 0);
  for (const m of motions) {
    if (!motionMatrix(T_B, 0, m, f, t, open, reduced)) continue;
    mulMatrix(out, o, T_A, 0, T_B, 0);
    T_A.set(out.subarray(o, o + 16));
    any = true;
  }
  mulMatrix(out, o, T_A, 0, T_C, 0);
  return any;
}

/** Tap state smoothing: reaches the target in 0.3 s; instantly under reduced motion. */
export function easeOpen(cur: number, target: number, dt: number, reduced: boolean): number {
  if (reduced) return target;
  const step = dt / TOGGLE_SECONDS;
  return cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step);
}

/** Per-instance phase offset (s): so copies of the same creation do not spin in sync. */
export const phaseOf = (uid: number): number => ((uid * 37) % 97) / 31;

/** Inverse of a rigid transform (rotation + translation, row vector); no scale. */
export function invRigid(out: Float32Array, o: number, n: ArrayLike<number>, no = 0): void {
  out.fill(0, o, o + 16);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out[o + r * 4 + c] = n[no + c * 4 + r]!;
  const tx = n[no + 12]!;
  const ty = n[no + 13]!;
  const tz = n[no + 14]!;
  for (let c = 0; c < 3; c++) out[o + 12 + c] = -(tx * out[o + c]! + ty * out[o + 4 + c]! + tz * out[o + 8 + c]!);
  out[o + 15] = 1;
}

/**
 * Editor preview: for a part whose vertices are already baked into world (editor root) coordinates,
 * the pre-transform matrix N^-1 * (A * N): the behavior plays on the same local axes as the node on the island.
 */
export function previewMatrix(out: Float32Array, o: number, motions: readonly FlatMotion[], f: NodeFrame, t: number, open: number, reduced: boolean): boolean {
  const nm = new Float32Array(16);
  const inv = new Float32Array(16);
  const an = new Float32Array(16);
  trsMatrix(nm, 0, f.pos, f.yaw);
  invRigid(inv, 0, nm);
  const any = nodeMatrix(an, 0, motions, f, t, open, reduced);
  mulMatrix(out, o, inv, 0, an, 0);
  return any;
}
