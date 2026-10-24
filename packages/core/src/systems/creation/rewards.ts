import type { Creation, SaveRoot } from "@minik/schema";
import type { Command } from "../../commands/types";
import type { ContentLookup } from "../../ports";

/**
 * Yaratım tamamlama ödülü (docs/24 §3.1 `cp.creation.finish`; §3.2 kural 3-4, 7-8; §3.8 EP). Yeni parça türü
 * yalnızca finish formülündeki `5*yeniTür` terimiyle sayılır (ayrı `cp.part.first` ödülü yok: çift sayım olmasın).
 * Durum ayrı alan istemez: ada `uniqueSeen` kümesi (CP "kimlik başına bir kez", docs/06 §6) anahtar aralıklarına
 * bölünür. Ödül `progression.markUnique` / `gather.effort` türetilmiş komutlarıyla gelir; geri al ters komutlarını
 * kendiliğinden toplar.
 */

/** Değerlendirilmiş yaratım (CP verdi ya da 0 verdi); yeniden bitirme/düzenleme ikinci ödül getirmez. */
const KEY_DONE = 1_000_000;
/** Yaratım için EP bir kez verildi. */
const KEY_EP = 1_500_000;
/** Bitmiş bir yaratımda ilk kez kullanılan parça türü (anahtar = idTable indeksi); CP'si finish formülündedir. */
const KEY_PART = 2_000_000;
/** Yenilik çarpanı için CP almış yaratım benzerlik sınıfları (baskın parça ailesi + boyut sınıfı), [2^29, 2^30). */
const KEY_CLASS = 2 ** 29;
/** CP almış parça çoklu kümesi özeti (kopya denetimi) ve CP veren yaratım sayacı. */
const KEY_HASH = 2 ** 30;

export const CREATION_MIN_PARTS = 3;
/** Yenilik çarpanı AS 21'de başlar; tekrar eden sınıf taban CP'nin %15'ini verir (kural 8). */
const NOVELTY_FROM_AS = 21;
const NOVELTY_REPEAT_PCT = 15;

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

/** Benzerlik sınıfı anahtarı: baskın parça ailesi (eşitlikte ada göre ilki) + boyut sınıfı (<10, <25, 25+ parça). */
function classKey(root: SaveRoot, content: ContentLookup, c: Creation): number {
  const n = new Map<string, number>();
  for (const t of c.parts) {
    if (t[1] < 0) continue;
    const id = root.idTable[t[1]];
    const fam = (id ? content.get<{ family?: string }>(id)?.family : undefined) ?? "none";
    n.set(fam, (n.get(fam) ?? 0) + 1);
  }
  let best = "none";
  let bc = 0;
  for (const [f, k] of [...n.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) if (k > bc) {
    best = f;
    bc = k;
  }
  const size = c.parts.length < 10 ? 0 : c.parts.length < 25 ? 1 : 2;
  return KEY_CLASS + (fnv(best) & 0xfffff) * 4 + size;
}

/**
 * `context`: "free" (Serbest Atölye) ise hiçbir ödül yok (kural 7); yaratım adaya taşınıp ada bağlamında
 * bitirilince kurallar uygulanır.
 */
export function finishRewards(root: SaveRoot, c: Creation, content: ContentLookup, context: "island" | "free" = "island", island = 0): Command[] {
  if (context === "free") return [];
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
    const cls = classKey(root, content, c);
    // Yenilik çarpanı (kural 8): AS 21+ ve sınıf daha önce CP aldıysa taban CP'nin %15'i, alt sınır 1.
    if (isl.level >= NOVELTY_FROM_AS && seen.has(cls)) cp = Math.max(1, Math.floor((cp * NOVELTY_REPEAT_PCT) / 100));
    out.push(mark(multisetKey(c), cp));
    if (!seen.has(cls)) out.push(mark(cls, 0));
  }
  // Türler yalnızca "görüldü" diye işaretlenir; CP'leri finish formülünde sayıldı.
  for (const r of fresh) out.push(mark(KEY_PART + r, 0));
  if (cp > 0) out.push(ep(5));
  else epOnce(1);
  return out;
}
