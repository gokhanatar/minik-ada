import { createRng, hash32, type Rng } from "@minik/core";

/**
 * Thin helpers on top of core's deterministic generator (`createRng`, docs/46 §3.3).
 * The simulator has no Math.random: the same seed gives the same run.
 */
export class SimRng {
  private readonly r: Rng;
  constructor(seed: number) {
    this.r = createRng(seed >>> 0, 0);
  }
  /** [0, 1) */
  f(): number {
    return this.r.nextU32() / 4294967296;
  }
  /** [lo, hi] integer */
  int(lo: number, hi: number): number {
    if (hi <= lo) return lo;
    return lo + this.r.int(hi - lo + 1);
  }
  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.f();
  }
  chance(p: number): boolean {
    return this.f() < p;
  }
  /** Weighted choice: [value, weight] pairs. */
  weighted<T>(pairs: readonly (readonly [T, number])[]): T {
    let total = 0;
    for (const [, w] of pairs) total += w;
    let x = this.f() * total;
    for (const [v, w] of pairs) {
      x -= w;
      if (x < 0) return v;
    }
    return pairs[pairs.length - 1]![0];
  }
}

/** Run seed: master seed + profile + policy + run index. */
export function runSeed(base: number, tag: string, run: number): number {
  let h = base >>> 0;
  for (let i = 0; i < tag.length; i++) h = hash32(h, tag.charCodeAt(i));
  return hash32(h, run + 1);
}

export { hash32 };
