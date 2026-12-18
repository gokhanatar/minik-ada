import type { LocaleConfig, TestLocale } from "./config";
import { mapLiterals, parseMessage, printMessage, type AstNode } from "./icu";
import type { LocalePack, Messages } from "./pack";

/**
 * Pseudo-locales (docs/45 §3.13): never shipped, generated from the reference pack (`tr`) on every
 * build, never edited by hand. Only plain text changes; placeholders and ICU syntax are preserved.
 */

const ACCENT: Record<string, string> = {
  a: "á", b: "ƀ", c: "ç", d: "ď", e: "é", f: "ƒ", g: "ğ", h: "ĥ", i: "í", j: "ĵ", k: "ķ", l: "ĺ", m: "ɱ",
  n: "ñ", o: "ö", p: "þ", q: "ʠ", r: "ŕ", s: "ş", t: "ţ", u: "ü", v: "ṽ", w: "ŵ", x: "ẋ", y: "ý", z: "ž",
  A: "Á", B: "Ɓ", C: "Ç", D: "Ď", E: "É", F: "Ƒ", G: "Ğ", H: "Ĥ", I: "Í", J: "Ĵ", K: "Ķ", L: "Ĺ", M: "Ṁ",
  N: "Ñ", O: "Ö", P: "Þ", Q: "Ǫ", R: "Ŕ", S: "Ş", T: "Ţ", U: "Ü", V: "Ṽ", W: "Ŵ", X: "Ẋ", Y: "Ý", Z: "Ž",
};
const VOWELS = /[aeiouıöüAEIOUİÖÜáéíóúÁÉÍÓÚ]/;
const PAD = ["á", "é", "í", "ö", "ü"];

/** 40% expansion: vowels are doubled; if that is not enough, accented vowels are appended. */
export function stretch(text: string, ratio = 0.4): string {
  const chars = Array.from(text);
  let extra = Math.ceil(chars.length * ratio);
  const out: string[] = [];
  for (const c of chars) {
    out.push(ACCENT[c] ?? c);
    if (extra > 0 && VOWELS.test(c)) {
      out.push(ACCENT[c] ?? c);
      extra--;
    }
  }
  for (let i = 0; extra > 0; i++, extra--) out.push(PAD[i % PAD.length]!);
  return out.join("");
}

const HEBREW_A = 0x05d0;

/** Maps Latin letters to Hebrew letters; digits and punctuation stay the same. */
export function toRtlLetters(text: string): string {
  return Array.from(text)
    .map((ch) => {
      const base = ch.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replace("ı", "i");
      const k = base.charCodeAt(0) - 97;
      if (base.length === 1 && k >= 0 && k < 26) return String.fromCharCode(HEBREW_A + k);
      return ch;
    })
    .join("");
}

/** Fixed 200-character CJK test set (docs/45 §3.6; not in the release pack). */
const CJK_SOURCE =
  "的一是不了人我在有他这中大来上国个到说们为子和你地出道也时年得就那要下以生会自着去之过家学对可她里后小么心多天而能好都然没日于起还发成事只作当想看文无开手十用主行方又如前所本见经头面公同三已老从动两长知民样现分将外但身些与高意进把法此实回二理美点月明其种声全工己话儿者向情部正名定女问力机给等几很业最间新什打便位因重被走电四第门相次东政海口使教西再平真听世气信北少关并内加化由却代军产入先山五太水万市眼体别处总才场师书比住员九笑性通目华报立马命张活难神数件安表原车白应路期叫死常提感金何更反合放做系计或司利受光王果亲界及今京务制解各任至清物台象记边共风";
export const CJK_TEST_SET: readonly string[] = [...new Set(Array.from(CJK_SOURCE))].slice(0, 200);

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Each word becomes 1–3 test characters and spaces are removed (deterministic). */
export function toCjk(text: string): string {
  return text
    .replace(/[\p{L}\p{M}]+/gu, (w) => {
      const h = fnv1a(w);
      const n = 1 + (h % 3);
      let s = "";
      for (let i = 0; i < n; i++) s += CJK_TEST_SET[(h >>> (i * 8)) % CJK_TEST_SET.length];
      return s;
    })
    .replace(/\s+/g, "");
}

function transform(msg: string, fn: (t: string) => string, wrap: boolean): string {
  if (msg === "") return "";
  const p = parseMessage(msg);
  // A broken source message stays as is; the validator already catches it as L03.
  if (!p.ok) return msg;
  let ast: AstNode[] = mapLiterals(p.ast, fn);
  if (wrap) {
    const lit = (value: string) => ({ type: 0, value }) as AstNode;
    ast = [lit("["), ...ast, lit("]")];
  }
  return printMessage(ast);
}

function mapMessages(m: Messages, fn: (msg: string) => string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(m)) out[k] = fn(v);
  return out;
}

export function pseudoConfig(code: TestLocale, ref: LocaleConfig): LocaleConfig {
  const base: LocaleConfig = { ...ref, code, nameNative: code, fallbackLocale: null, affixRules: null };
  switch (code) {
    case "pseudo-long":
      return { ...base, expansionAllowance: 1.4 };
    case "pseudo-rtl":
      // The Intl locale stays the reference one (same plural categories); layout and direction are mirrored.
      return {
        ...base,
        direction: "rtl",
        script: "hebr",
        mirrorIcons: true,
        fontScale: 1.05,
        lineHeight: { body: 1.4, heading: 1.3, label: 1.3 },
        fontStack: { body: ["Varela Round"], heading: ["Varela Round"], numeric: ["Varela Round"], world: ["Varela Round"] },
      };
    case "pseudo-cjk":
      return {
        ...base,
        script: "hans",
        caseLocale: "zh-Hans",
        lineBreak: "segmenter",
        lineBreakStrictness: "strict",
        lineHeight: { body: 1.5, heading: 1.35, label: 1.35 },
        expansionAllowance: 0.7,
        graphemeLimitFactor: 0.5,
        ime: true,
        fontStack: { body: ["Resource Han Rounded CN"], heading: ["Resource Han Rounded CN"], numeric: ["Nunito"], world: ["Resource Han Rounded CN"] },
        search: { steps: ["nfkc", "lower", "collapse", "segment"], fold: {}, minQueryGraphemes: 1 },
        collation: { sensitivity: "base", numeric: true },
      };
    case "empty":
      return { ...base, voice: { available: false, defaultOn: false } };
  }
}

/** Pseudo-locale pack from the reference pack. */
export function makePseudoPack(code: TestLocale, ref: LocalePack): LocalePack {
  const config = pseudoConfig(code, ref.config);
  const fn: (msg: string) => string =
    code === "pseudo-long"
      ? (m) => transform(m, (t) => stretch(t), true)
      : code === "pseudo-rtl"
        ? (m) => transform(m, toRtlLetters, false)
        : code === "pseudo-cjk"
          ? (m) => transform(m, toCjk, false)
          : () => "";
  return { code, config, ui: mapMessages(ref.ui, fn), content: mapMessages(ref.content, fn) };
}
