import type { ContentLookup } from "../ports";

/**
 * Yerel ad süzgeci (docs/32 §3.5, plan §3.12): saf, ağsız, cihaz içi kelime listesi. Yaratım adı,
 * plan adı ve içe aktarılan adlar aynı fonksiyondan geçer (tek kaynak). Sonuç yalnızca karar ve
 * kategori verir; hangi sözcüğün takıldığı dışarı söylenmez (ret deneyimi docs/32 §3.5).
 *
 * Aşamalar: 1 biçim (grafem sınırı, izinli karakter, rakam sınırı, karışık yazı sistemi) ->
 * 2 normalizasyon (NFKC, Türkçe küçük harf, iskelet katlama ı/i ğ/g ..., benzer karakter, tekrar
 * daraltma, ayraçsız biçim) -> 3 liste eşleme (exact/stem/anywhere/allow) -> 4 kişisel veri ve
 * iletişim kalıpları. Liste içerik kuralıdır: `name-filter` (eski `blocked` alanı `anywhere` sayılır).
 */

export const NAME_MAX_GRAPHEMES = 24;
/** Toplam rakam sınırı: telefon numarası parçalarını engeller. */
export const NAME_MAX_DIGITS = 4;

export type FilterCategory = "profanity" | "sexual" | "hate" | "threat" | "drugs" | "pii" | "contact" | "impersonation";
export type TextCheckCode = "empty" | "too_long" | "bad_char" | "no_letter" | "too_many_digits" | "mixed_script" | "name_blocked";
export type TextCheck = { ok: true; text: string } | { ok: false; code: TextCheckCode; category?: FilterCategory };

export interface FilterLists {
  exact: readonly string[];
  stem: readonly string[];
  anywhere: readonly string[];
  allow: readonly string[];
}

const EMPTY_LISTS: FilterLists = { exact: [], stem: [], anywhere: [], allow: [] };

/** `name-filter` kuralı: `{ exact?, stem?, anywhere?, allow?, blocked? }`. */
export function filterLists(content: ContentLookup): FilterLists {
  const r = content.rule<Partial<Record<keyof FilterLists | "blocked", unknown>>>("name-filter");
  if (!r) return EMPTY_LISTS;
  const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length > 0) : []);
  return { exact: list(r.exact), stem: list(r.stem), anywhere: [...list(r.anywhere), ...list(r.blocked)], allow: list(r.allow) };
}

// --- grafem ---------------------------------------------------------------------------

const MARK = /\p{M}/u;
const ZWJ = 0x200d;
const isRegional = (cp: number) => cp >= 0x1f1e6 && cp <= 0x1f1ff;

/** Belirleyici grafem sayımı: birleşen işaret, ZWJ ile bağlanan ve bölgesel gösterge çiftleri tek sayılır. */
export function graphemeCount(s: string): number {
  let n = 0;
  let joinNext = false;
  let regionalOpen = false;
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp === ZWJ) {
      joinNext = true;
      continue;
    }
    if (joinNext || MARK.test(ch)) {
      joinNext = false;
      continue;
    }
    if (isRegional(cp)) {
      if (regionalOpen) {
        regionalOpen = false;
        continue;
      }
      regionalOpen = true;
    } else regionalOpen = false;
    n++;
  }
  return n;
}

/** Gösterilecek biçim: NFC, art arda boşluk teke, baş/son kırpılır. */
export function tidyText(s: string): string {
  return s.normalize("NFC").replace(/\s+/gu, " ").trim();
}

// --- aşama 2: normalizasyon ------------------------------------------------------------

const FOLD: Readonly<Record<string, string>> = { ı: "i", ğ: "g", ş: "s", ç: "c", ö: "o", ü: "u" };
const LOOKALIKE: Readonly<Record<string, string>> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };

/**
 * Arama/sıralama katlaması (docs/32 §3.7, aşama 2'nin 1-3. adımları): NFKC, Türkçe küçük harf,
 * iskelet katlama (ı -> i, ğ -> g ...), aksanlar atılır.
 */
export function foldText(s: string): string {
  const low = s.normalize("NFKC").toLocaleLowerCase("tr");
  let out = "";
  for (const ch of low) out += FOLD[ch] ?? ch;
  return out.normalize("NFD").replace(/\p{M}/gu, "");
}

const collapse = (s: string, keep: 1 | 2) => s.replace(/(.)\1+/gu, (m: string, c: string) => c.repeat(Math.min(keep, [...m].length)));

function skeleton(s: string): string {
  let out = "";
  for (const ch of foldText(s)) out += LOOKALIKE[ch] ?? ch;
  return out;
}

/** Sözcükler ve ayraçsız birleşik dize; her biri iki daraltma biçiminde (tekrar teke / ikiye). */
function forms(s: string, allow: ReadonlySet<string>): { seq: string[]; words: string[]; joined: string[] } {
  const raw = skeleton(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 0);
  const kept = raw.filter((w) => !allow.has(w) && !allow.has(collapse(w, 1)));
  const words = new Set<string>();
  for (const w of kept) for (const v of [w, collapse(w, 1), collapse(w, 2)]) words.add(v);
  const j = kept.join("");
  return { seq: kept.map((w) => collapse(w, 1)), words: [...words], joined: [...new Set([j, collapse(j, 1), collapse(j, 2)])] };
}

const memo = new WeakMap<readonly string[], string[]>();
function normList(list: readonly string[]): string[] {
  let v = memo.get(list);
  if (!v) {
    v = list.map((w) => skeleton(w).replace(/[^\p{L}\p{N}]+/gu, "")).filter((w) => w.length > 0);
    memo.set(list, v);
  }
  return v;
}

// --- aşama 4: kişisel veri ve iletişim (dilden bağımsız, `filter.common`) ----------------------

const CONTACT_WORDS = new Set(["numara", "numaram", "whatsapp", "instagram", "insta", "tiktok", "snapchat", "discord", "telegram", "youtube", "dm"]);
const LINK_WORDS = new Set(["http", "https", "www", "com", "net", "org"]);
const IMPERSONATION_WORDS = new Set(["admin", "moderator", "yetkili", "resmi", "destek"]);
const NUMBER_WORDS = new Set(["sifir", "bir", "iki", "uc", "dort", "bes", "alti", "yedi", "sekiz", "dokuz", "on"]);

function commonPattern(seq: readonly string[], words: readonly string[], joined: readonly string[]): FilterCategory | null {
  let run = 0;
  for (const w of words) {
    if (LINK_WORDS.has(w)) return "pii";
    if (CONTACT_WORDS.has(w)) return "contact";
    if (IMPERSONATION_WORDS.has(w)) return "impersonation";
  }
  // Yazıyla telefon: art arda 5 ve üzeri sayı sözcüğü (sıralı sözcük listesi üzerinde).
  for (const w of seq) {
    run = NUMBER_WORDS.has(w) ? run + 1 : 0;
    if (run >= 5) return "pii";
  }
  for (const j of joined) {
    if (j.includes("http") || j.includes("www")) return "pii";
    if (j.includes("yazbana")) return "contact";
    if (j.includes("minikekibi")) return "impersonation";
  }
  return null;
}

// --- aşama 1: biçim -------------------------------------------------------------------

const ALLOWED_CHAR = /^[\p{L}\p{M}\p{Nd} '’-]$/u;
const SCRIPTS: readonly RegExp[] = [/\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u, /\p{Script=Arabic}/u, /\p{Script=Hebrew}/u, /\p{Script=Han}/u, /\p{Script=Hiragana}/u, /\p{Script=Katakana}/u, /\p{Script=Hangul}/u];

function scriptOf(ch: string): number {
  for (let i = 0; i < SCRIPTS.length; i++) if (SCRIPTS[i]!.test(ch)) return i;
  return -1;
}

function mixedScript(text: string): boolean {
  for (const word of text.split(/[\s'’-]+/u)) {
    let seen = -1;
    for (const ch of word) {
      if (!/\p{L}/u.test(ch)) continue;
      const s = scriptOf(ch);
      // Japonca hece alfabeleri Han ile aynı sözcükte doğaldır.
      const fam = s >= 5 && s <= 7 ? 5 : s;
      if (seen === -1) seen = fam;
      else if (seen !== fam) return true;
    }
  }
  return false;
}

export interface CheckOptions {
  /** Yüzey grafem sınırı (ad 24, açıklama 80). */
  maxGraphemes?: number;
}

/** Tam süzgeç: biçim + normalizasyon + listeler + ortak kalıplar. */
export function checkText(raw: string, lists: FilterLists, opts: CheckOptions = {}): TextCheck {
  // Denetim, biçim (sıfır genişlikli, yön geçersiz kılma) ve satır sonu karakterleri adda yer alamaz.
  if (/[\p{Cc}\p{Cf}]/u.test(raw)) return { ok: false, code: "bad_char" };
  const text = tidyText(raw);
  if (text.length === 0) return { ok: false, code: "empty" };
  if (graphemeCount(text) > (opts.maxGraphemes ?? NAME_MAX_GRAPHEMES)) return { ok: false, code: "too_long" };
  let letters = 0;
  let digits = 0;
  for (const ch of text) {
    if (!ALLOWED_CHAR.test(ch)) return { ok: false, code: "bad_char" };
    if (/\p{L}/u.test(ch)) letters++;
    else if (/\p{Nd}/u.test(ch)) digits++;
  }
  if (letters === 0) return { ok: false, code: "no_letter" };
  if (digits > NAME_MAX_DIGITS) return { ok: false, code: "too_many_digits" };
  if (mixedScript(text)) return { ok: false, code: "mixed_script" };

  const allow = new Set(normList(lists.allow));
  const { seq, words, joined } = forms(text, allow);
  const exact = normList(lists.exact);
  const stem = normList(lists.stem);
  const anywhere = normList(lists.anywhere);
  for (const w of words) {
    if (exact.includes(w)) return { ok: false, code: "name_blocked", category: "profanity" };
    for (const s of stem) if (w.startsWith(s)) return { ok: false, code: "name_blocked", category: "profanity" };
  }
  for (const j of joined) for (const a of anywhere) if (j.includes(a)) return { ok: false, code: "name_blocked", category: "profanity" };
  const common = commonPattern(seq, words, joined);
  if (common) return { ok: false, code: "name_blocked", category: common };
  return { ok: true, text };
}

/** İçerikteki `name-filter` listeleriyle ad denetimi (yaratım, plan, içe aktarma). */
export function checkNameText(raw: string, content: ContentLookup, maxGraphemes = NAME_MAX_GRAPHEMES): TextCheck {
  return checkText(raw, filterLists(content), { maxGraphemes });
}
