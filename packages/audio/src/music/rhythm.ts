import { hashParts, seeded } from "../rng";
import { pentaMidi } from "../theory";

/**
 * Ritim mini oyunu kalıpları (docs/66 İP-19). Süre yok: kalıp, sırayla dokunulacak ped dizisidir;
 * yanlış ped yalnız kendi sesini çalar (bedel yok). 12 kalıp 12 plağa karşılık gelir; kalıp
 * uzunluğu 3'ten 5'e yavaşça artar. Perdeler Do majör pentatonik (Do Re Mi Sol La).
 */

export const PAD_COUNT = 5;
export const PATTERN_STEPS = (pattern: number): number => 3 + Math.min(2, Math.floor(Math.max(0, pattern) / 4));

/** Kalıp numarası -> ped dizisi (art arda aynı ped gelmez). Saf ve belirleyici. */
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
