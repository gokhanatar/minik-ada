/**
 * Island Level thresholds (plan §3.2, docs/24): two-zone formula, rounded to integers.
 * CP(n) = 50 * n^1.8 (n <= 20); for n > 20 a 1.097^(n-20) multiplier. AS 1 = 0 CP.
 * First-hour curve (A13): the AS 6 and 7 thresholds are 6% and 10% lower; AS 8 and above are unchanged.
 * Exact coefficients are locked in the economy simulator; if they change, this is the single source.
 */
export const AS_MAX = 40;

const EARLY_FACTOR: Readonly<Record<number, number>> = { 6: 0.94, 7: 0.9 };

export const AS_THRESHOLDS: readonly number[] = (() => {
  const t: number[] = [0, 0];
  for (let n = 2; n <= AS_MAX; n++) {
    const base = 50 * Math.pow(n, 1.8) * (EARLY_FACTOR[n] ?? 1);
    t.push(Math.round(n > 20 ? base * Math.pow(1.097, n - 20) : base));
  }
  return t;
})();

/** Island Level for the given CP and version cap. */
export function levelForCp(cp: number, cap = AS_MAX): number {
  let level = 1;
  for (let n = 2; n <= Math.min(cap, AS_MAX); n++) {
    if (cp >= AS_THRESHOLDS[n]!) level = n;
    else break;
  }
  return level;
}
