import { hashParts, seeded } from "../rng";
import { pentaMidi } from "../theory";

/**
 * Rhythm minigame patterns (docs/66 İP-19). No timer: a pattern is a sequence of pads to tap in
 * order; a wrong pad just plays its own sound (no penalty). The 12 patterns map to 12 records;
 * pattern length grows slowly from 3 to 5. Pitches are C major pentatonic (C D E G A).
 */

export const PAD_COUNT = 5;
export const PATTERN_STEPS = (pattern: number): number => 3 + Math.min(2, Math.floor(Math.max(0, pattern) / 4));

/** Pattern number -> pad sequence (the same pad never repeats back to back). Pure and deterministic. */
export function rhythmPattern(pattern: number): number[] {
  const r = seeded(hashParts("rhythm", pattern));
  const out: number[] = [];
  let prev = -1;
  for (let i = 0; i < PATTERN_STEPS(pattern); i++) {
    let s = r.int(PAD_COUNT);
    if (s === prev) s = (s + 1 + r.int(PAD_COUNT - 1)) % PAD_COUNT;
    out.push(s);
    prev = s;
  }
  return out;
}

export const padMidi = (pad: number): number => pentaMidi(pad, 72);
