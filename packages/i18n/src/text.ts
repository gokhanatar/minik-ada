import type { LocaleConfig } from "./config";

/**
 * Locale-aware text helpers (docs/45 §3.7, §3.10, §3.11). Length is graphemes, not bytes;
 * case is always done with `caseLocale` ("displayed text is localized, machine text is not").
 */

type SegmenterCtor = new (locale?: string, opts?: { granularity: "grapheme" | "word" | "sentence" }) => {
  segment(text: string): Iterable<{ segment: string; isWordLike?: boolean }>;
};

function segmenter(): SegmenterCtor | undefined {
  return (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter;
}

/** Grapheme clusters; falls back to counting code points when `Intl.Segmenter` is missing (docs/45 §5). */
export function graphemes(text: string, locale?: string): string[] {
  const S = segmenter();
  if (!S) return Array.from(text);
  return Array.from(new S(locale, { granularity: "grapheme" }).segment(text), (s) => s.segment);
}

export function graphemeLength(text: string, locale?: string): number {
  return graphemes(text, locale).length;
}

/** At most `max` graphemes; never breaks in the middle of a combined grapheme/emoji. */
export function truncateGraphemes(text: string, max: number, locale?: string): string {
  const g = graphemes(text, locale);
  return g.length <= max ? text : g.slice(0, Math.max(0, max)).join("");
}

/** Word segments (line break candidates in languages without spaces). */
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

/** CSS equivalent of the line break mode (docs/45 §3.7). Never overflow: the grapheme boundary is the last resort. */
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
 * CSS `font-family` string. The stack always ends with the system fallback (docs/45 §3.5):
 * a character missing from the pack font falls back to the system font instead of "tofu".
 */
export function fontFamilyCss(stack: readonly string[]): string {
  const list = [...stack];
  for (const t of TAIL) if (!list.includes(t)) list.push(t);
  return list.map((f) => (GENERIC.has(f) ? f : `"${f.replace(/"/g, "")}"`)).join(", ");
}

/** CSS variables applied to the root element: the layout stretches with these factors (docs/45 §3.8). */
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
    // Label floor: Latin 11 sp at 85% scale, CJK 14 sp at every scale (docs/44 §3.3, docs/45 §3.8).
    "--label-min": c.script === "hans" || c.script === "hant" || c.script === "jpan" || c.script === "kore" ? "14px" : "11px",
  };
}
