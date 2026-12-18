/**
 * Money flight (moment of gain): pure geometry and timing. Time accumulates with `dt` (frame hook);
 * no timers. No randomness: the spread derives from the index.
 */

export interface Pt {
  x: number;
  y: number;
}

export interface Flight {
  /** Wait before starting (s); once elapsed, the flight runs. */
  delay: number;
  /** Flight duration (s). */
  dur: number;
  from: Pt;
  ctrl: Pt;
  to: Pt;
}

export interface FlightState {
  started: boolean;
  done: boolean;
  pos: Pt;
  scale: number;
  alpha: number;
}

/** Sprite count by amount: 1..8 (larger amounts get more pieces, but capped). */
export function coinCount(amount: number): number {
  if (!(amount > 0)) return 0;
  return Math.max(1, Math.min(8, Math.ceil(Math.log2(amount + 1))));
}

const STAGGER = 0.07;
const DURATION = 0.75;

/** Flight of `n` pieces: a small fan at the start, then an arc to the target. */
export function makeFlights(n: number, from: Pt, to: Pt): Flight[] {
  const out: Flight[] = [];
  for (let i = 0; i < n; i++) {
    // Lateral offset from the index: alternating between -1..1.
    const side = i % 2 === 0 ? 1 : -1;
    const spread = ((i + 1) >> 1) / Math.max(1, n >> 1);
    const start: Pt = { x: from.x + side * spread * 36, y: from.y + (i % 3) * 8 };
    const ctrl: Pt = { x: (start.x + to.x) / 2 + side * (40 + spread * 40), y: Math.min(start.y, to.y) - 60 };
    out.push({ delay: i * STAGGER, dur: DURATION, from: start, ctrl, to });
  }
  return out;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function flightAt(f: Flight, age: number): FlightState {
  const t = clamp01((age - f.delay) / f.dur);
  const started = age >= f.delay;
  // Smooth ease-in-out (smoothstep).
  const e = t * t * (3 - 2 * t);
  const u = 1 - e;
  const pos: Pt = {
    x: u * u * f.from.x + 2 * u * e * f.ctrl.x + e * e * f.to.x,
    y: u * u * f.from.y + 2 * u * e * f.ctrl.y + e * e * f.to.y,
  };
  return { started, done: t >= 1, pos, scale: 1 - 0.4 * e, alpha: t > 0.85 ? clamp01((1 - t) / 0.15) : 1 };
}
