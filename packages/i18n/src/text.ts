import type { LocaleConfig } from "./config";

/**
 * Yerele duyarlı metin yardımcıları (docs/45 §3.7, §3.10, §3.11). Uzunluk bayt değil grafem;
 * büyük/küçük harf her zaman `caseLocale` ile ("görünen metin yerelli, makine metni yerelsiz").
 */

type SegmenterCtor = new (locale?: string, opts?: { granularity: "grapheme" | "word" | "sentence" }) => {
  segment(text: string): Iterable<{ segment: string; isWordLike?: boolean }>;
};

function segmenter(): SegmenterCtor | undefined {
  return (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter;
}

/** Grafem kümeleri; `Intl.Segmenter` yoksa kod noktası sayımına düşer (docs/45 §5). */
export function graphemes(text: string, locale?: string): string[] {
  const S = segmenter();
  if (!S) return Array.from(text);
  return Array.from(new S(locale, { granularity: "grapheme" }).segment(text), (s) => s.segment);
}

export function graphemeLength(text: string, locale?: string): number {
  return graphemes(text, locale).length;
}

/** En çok `max` grafem; birleşik grafem/emoji ortasından kırılmaz. */
export function truncateGraphemes(text: string, max: number, locale?: string): string {
  const g = graphemes(text, locale);
  return g.length <= max ? text : g.slice(0, Math.max(0, max)).join("");
}

/** Sözcük bölütleri (boşluksuz dillerde satır kırma adayları). */
export function wordSegments(text: string, locale?: string): string[] {
  const S = segmenter();
  if (!S) return text.split(/(\s+)/).filter((s) => s.length > 0);
  return Array.from(new S(locale, { granularity: "word" }).segment(text), (s) => s.segment);
}

export function upper(text: string, caseLocale: string): string {
  return text.toLocaleUpperCase(caseLocale);
}

export function lower(text: string, caseLocale: string): string {
  return text.toLocaleLowerCase(caseLocale);
}

/** Satır kırma kipinin CSS karşılığı (docs/45 §3.7). Taşma asla: son çare grafem sınırı. */
export function lineBreakCss(c: LocaleConfig): Record<string, string> {
  return {
    "word-break": c.lineBreak === "keep-all" ? "keep-all" : "normal",
    "line-break": c.lineBreakStrictness,
    "overflow-wrap": "anywhere",
    hyphens: "manual",
  };
}

const GENERIC = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-rounded", "ui-sans-serif", "ui-serif", "ui-monospace", "emoji", "math"]);
const TAIL = ["ui-rounded", "system-ui", "sans-serif"];

/**
 * CSS `font-family` dizgisi. Yığın her zaman sistem geri düşüşüyle biter (docs/45 §3.5):
 * paket yazı tipinde olmayan karakter "tofu" yerine sistem yazı tipine düşer.
 */
export function fontFamilyCss(stack: readonly string[]): string {
  const list = [...stack];
  for (const t of TAIL) if (!list.includes(t)) list.push(t);
  return list.map((f) => (GENERIC.has(f) ? f : `"${f.replace(/"/g, "")}"`)).join(", ");
}

/** Kök öğeye uygulanacak CSS değişkenleri: düzen bu katsayılarla esner (docs/45 §3.8). */
export function localeCssVars(c: LocaleConfig): Record<string, string> {
  const lb = lineBreakCss(c);
  return {
    "--font-body": fontFamilyCss(c.fontStack.body),
    "--font-heading": fontFamilyCss(c.fontStack.heading),
    "--font-numeric": fontFamilyCss(c.fontStack.numeric),
    "--font-scale": String(c.fontScale),
    "--lh-body": String(c.lineHeight.body),
    "--lh-heading": String(c.lineHeight.heading),
    "--lh-label": String(c.lineHeight.label),
    "--letter-spacing": `${c.letterSpacing}em`,
    "--word-break": lb["word-break"]!,
    "--line-break": lb["line-break"]!,
    // Etiketin alt sınırı: Latin %85 ölçekte 11 sp, CJK her ölçekte 14 sp (docs/44 §3.3, docs/45 §3.8).
    "--label-min": c.script === "hans" || c.script === "hant" || c.script === "jpan" || c.script === "kore" ? "14px" : "11px",
  };
}
