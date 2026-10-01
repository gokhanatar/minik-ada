/**
 * Durumdaki `(seed, counter)` çiftinden türeyen belirleyici üreteç (docs/46 §3.3).
 * Aynı seed ve sayaçla her çağrı aynı sayıyı verir; yeniden oynatma bu sayede tutarlıdır.
 */
export function hash32(seed: number, counter: number): number {
  let h = (seed ^ Math.imul(counter, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export interface Rng {
  /** 0..2^32-1 arası tamsayı. */
  nextU32(): number;
  /** [0, n) arası tamsayı. */
  int(n: number): number;
  /** Kullanılan toplam sayaç (dispatcher duruma geri yazar). */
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
