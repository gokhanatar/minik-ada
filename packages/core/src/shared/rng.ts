/**
 * Deterministic generator derived from the `(seed, counter)` pair in state (docs/46 §3.3).
 * Every call with the same seed and counter yields the same number; this keeps replay consistent.
 */
export function hash32(seed: number, counter: number): number {
  let h = (seed ^ Math.imul(counter, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export interface Rng {
  /** Integer in 0..2^32-1. */
  nextU32(): number;
  /** Integer in [0, n). */
  int(n: number): number;
  /** Total counter used (the dispatcher writes it back to state). */
  readonly counter: number;
}

export function createRng(seed: number, counter: number): Rng {
  let c = counter;
  return {
    nextU32() {
      return hash32(seed, c++);
    },
    int(n: number) {
      if (n <= 0) return 0;
      return hash32(seed, c++) % n;
    },
    get counter() {
      return c;
    },
  };
}
