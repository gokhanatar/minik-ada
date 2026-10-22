/**
 * Ada Seviyesi eşikleri (plan §3.2, docs/24): iki bölgeli formül, tamsayıya yuvarlanmış.
 * CP(n) = 50 * n^1.8 (n <= 20); n > 20 için 1.0945^(n-20) çarpanı. AS 1 = 0 CP.
 * Kesin katsayılar ekonomi simülatöründe kilitlenir; değişirse burası tek kaynaktır.
 */
export const AS_MAX = 40;

export const AS_THRESHOLDS: readonly number[] = (() => {
  const t: number[] = [0, 0];
  for (let n = 2; n <= AS_MAX; n++) {
    const base = 50 * Math.pow(n, 1.8);
    t.push(Math.round(n > 20 ? base * Math.pow(1.0945, n - 20) : base));
  }
  return t;
})();

/** Verilen CP ve sürüm tavanı için Ada Seviyesi. */
export function levelForCp(cp: number, cap = AS_MAX): number {
  let level = 1;
  for (let n = 2; n <= Math.min(cap, AS_MAX); n++) {
    if (cp >= AS_THRESHOLDS[n]!) level = n;
    else break;
  }
  return level;
}
