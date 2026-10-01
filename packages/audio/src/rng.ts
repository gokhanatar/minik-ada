/**
 * Ses için küçük tohumlu rastgelelik. Oyun durumundaki Rng'den bağımsızdır: ses varyasyonu
 * durumu etkilemez, ama aynı tohum her zaman aynı sesi verir (docs/34 §3.12).
 */

export interface Rand {
  /** [0, 1) */
  next(): number;
  /** [a, b) */
  range(a: number, b: number): number;
  /** [0, n) tamsayı */
  int(n: number): number;
  pick<T>(arr: readonly T[]): T;
  /** -1..1 arası simetrik */
  signed(): number;
}

/** FNV-1a 32 bit. */
export function hashStr(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function hashParts(...parts: Array<string | number | undefined>): number {
  return hashStr(parts.map((p) => (p === undefined ? "~" : String(p))).join("|"));
}

/** mulberry32: hızlı, deterministik, dağılımı ses için yeterli. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (n) => Math.floor(next() * n),
    pick: <T>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)] as T,
    signed: () => next() * 2 - 1,
  };
}
