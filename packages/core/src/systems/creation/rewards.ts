import type { Creation, SaveRoot } from "@minik/schema";
import type { Command } from "../../commands/types";

/**
 * Yaratım tamamlama ödülü (docs/24 §3.1 `cp.creation.finish`, `cp.part.first`; §3.2 kural 3-4; §3.8 EP).
 * Durum ayrı alan istemez: ada `uniqueSeen` kümesi (CP "kimlik başına bir kez", docs/06 §6) anahtar aralıklarına
 * bölünür. Ödül `progression.markUnique` / `gather.effort` türetilmiş komutlarıyla gelir; geri al ters komutlarını
 * kendiliğinden toplar.
 */

/** Değerlendirilmiş yaratım (CP verdi ya da 0 verdi); yeniden bitirme/düzenleme ikinci ödül getirmez. */
const KEY_DONE = 1_000_000;
/** Yaratım için EP bir kez verildi. */
const KEY_EP = 1_500_000;
/** Bitmiş bir yaratımda ilk kez kullanılan parça türü (anahtar = idTable indeksi). */
const KEY_PART = 2_000_000;
/** CP almış parça çoklu kümesi özeti (kopya denetimi) ve CP veren yaratım sayacı. */
const KEY_HASH = 2 ** 30;

export const CREATION_MIN_PARTS = 3;
const PART_FIRST_CP = 5;

function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Parça çoklu kümesi (varlık + adet, konumdan bağımsız) özeti. */
function multisetKey(c: Creation): number {
  const n = new Map<number, number>();
  for (const t of c.parts) n.set(t[1], (n.get(t[1]) ?? 0) + 1);
  const s = [...n.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}:${v}`).join(",");
  return KEY_HASH + (fnv(s) & (KEY_HASH - 1));
}

/** Sıra çarpanı: 1-10. yaratım %100, 11-30. %50, sonrası %20; alt sınır 5 (kural 3). */
function orderScaled(base: number, order: number): number {
  const pct = order <= 10 ? 100 : order <= 30 ? 50 : 20;
  return Math.max(5, Math.floor((base * pct) / 100));
}

export function finishRewards(root: SaveRoot, c: Creation, island = 0): Command[] {
  const isl = root.islands[island];
  if (!isl) return [];
  const seen = new Set(isl.uniqueSeen);
  const out: Command[] = [];
  const done = KEY_DONE + c.id;
  const epKey = KEY_EP + c.id;
  const ep = (n: number): Command => ({ type: "gather.effort", payload: { n, cat: "create", island } });
  const mark = (defIx: number, cp: number): Command => ({ type: "progression.markUnique", payload: { defIx, cp, island } });

  const epOnce = (n: number): void => {
    if (seen.has(epKey)) return;
    out.push(mark(epKey, 0), ep(n));
  };
  if (seen.has(done)) return out;
  if (c.parts.length < CREATION_MIN_PARTS) {
    // CP vermeyen yaratım 1 EP; aç-bitir döngüsü ikinci kez EP getirmez.
    epOnce(1);
    return out;
  }

  // Modül örnekleri (ref < 0) parça türü sayılmaz; yalnızca kataloğun parçaları.
  const types = [...new Set(c.parts.map((t) => t[1]).filter((r) => r >= 0))];
  const fresh = types.filter((r) => !seen.has(KEY_PART + r));
  const dupe = seen.has(multisetKey(c));
  out.push(mark(done, 0));
  let cp = 0;
  if (!dupe) {
    const order = [...seen].filter((k) => k >= KEY_HASH).length + 1;
    const base = 65 + 5 * Math.min(fresh.length, 10) + (c.parts.length >= 10 ? 10 : 0);
    cp = orderScaled(base, order);
    out.push(mark(multisetKey(c), cp));
  }
  for (const r of fresh) out.push(mark(KEY_PART + r, PART_FIRST_CP));
  if (cp > 0) out.push(ep(5));
  else epOnce(1);
  return out;
}
