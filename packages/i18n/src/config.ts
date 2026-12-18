import { z } from "zod";

/**
 * Locale pack behavior settings (docs/45 §3.2). Language is data: there is no `if (lang === ...)`
 * in code; direction, font, line height and line breaking are read from here. Unknown fields are errors.
 */

export const SCRIPTS = ["latin", "cyrillic", "greek", "hans", "hant", "jpan", "kore", "arab", "hebr", "thai", "deva"] as const;
export type Script = (typeof SCRIPTS)[number];

/** Joined/complex scripts: letter spacing must be 0 (docs/45 §3.8). */
export const COMPLEX_SCRIPTS: ReadonlySet<Script> = new Set(["arab", "deva", "thai"]);
/** Han/kana/hangul: pack fonts are large and load only when that language is selected (docs/45 §3.6). */
export const CJK_SCRIPTS: ReadonlySet<Script> = new Set(["hans", "hant", "jpan", "kore"]);

const Semver = z.string().regex(/^\d+\.\d+\.\d+$/);
const Stack = z.array(z.string().min(1)).min(1);
const SearchStep = z.enum(["nfkc", "lower", "stripMarks", "punctToSpace", "collapse", "segment", "fold"]);

export const LocaleConfigSchema = z.strictObject({
  code: z.string().regex(/^([a-z]{2,3}(-[A-Za-z0-9]{2,8})*|pseudo-[a-z]+|empty)$/),
  nameNative: z.string(),
  direction: z.enum(["ltr", "rtl"]),
  script: z.enum(SCRIPTS),
  fallbackLocale: z.string().nullable(),
  fontStack: z.strictObject({ body: Stack, heading: Stack, numeric: Stack, world: Stack }),
  fontScale: z.number().min(0.5).max(2),
  lineHeight: z.strictObject({ body: z.number().min(1).max(2.5), heading: z.number().min(1).max(2.5), label: z.number().min(1).max(2.5) }),
  letterSpacing: z.number().min(-0.2).max(0.5),
  lineBreak: z.enum(["word", "segmenter", "keep-all"]),
  lineBreakStrictness: z.enum(["auto", "loose", "normal", "strict"]),
  hyphenation: z.enum(["none", "manual"]),
  expansionAllowance: z.number().min(0.3).max(3),
  number: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  date: z.record(z.string(), z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))),
  pluralRule: z.literal("intl"),
  collation: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  caseLocale: z.string().min(2),
  search: z.strictObject({
    steps: z.array(SearchStep),
    fold: z.record(z.string(), z.string()),
    minQueryGraphemes: z.number().int().min(1).max(8),
    kanaFold: z.boolean().optional(),
  }),
  affixRules: z.string().nullable(),
  graphemeLimitFactor: z.number().min(0.1).max(2),
  ime: z.boolean(),
  quotes: z.tuple([z.string(), z.string()]),
  listFormat: z.strictObject({ style: z.enum(["long", "short", "narrow"]), type: z.enum(["conjunction", "disjunction", "unit"]) }),
  voice: z.strictObject({ available: z.boolean(), defaultOn: z.boolean() }),
  mirrorIcons: z.boolean(),
  minAppVersion: Semver,
  packVersion: Semver,
});

export type LocaleConfig = z.infer<typeof LocaleConfigSchema>;

/** Consistency rules outside the schema (docs/45 §3.14 L10). Empty array = consistent. */
export function configConsistency(c: LocaleConfig): string[] {
  const out: string[] = [];
  if (c.direction === "rtl" && !c.mirrorIcons) out.push("direction=rtl iken mirrorIcons true olmalı");
  if (c.direction === "ltr" && c.mirrorIcons) out.push("direction=ltr iken mirrorIcons false olmalı");
  if (COMPLEX_SCRIPTS.has(c.script) && c.letterSpacing !== 0) out.push(`${c.script} betiğinde letterSpacing 0 olmalı`);
  if ((c.script === "hans" || c.script === "hant" || c.script === "jpan" || c.script === "thai") && c.lineBreak !== "segmenter") {
    out.push(`${c.script} betiğinde lineBreak segmenter olmalı`);
  }
  if (c.script === "kore" && c.lineBreak !== "keep-all") out.push("kore betiğinde lineBreak keep-all olmalı");
  return out;
}

/** Pseudo-locales are not shipped; they carry a real locale for Intl and `lang` (caseLocale). */
export const TEST_LOCALES = ["pseudo-long", "pseudo-rtl", "pseudo-cjk", "empty"] as const;
export type TestLocale = (typeof TEST_LOCALES)[number];

export function isTestLocale(code: string): code is TestLocale {
  return (TEST_LOCALES as readonly string[]).includes(code);
}

/** BCP 47 tag passed to the Intl formatters and the root `lang` attribute. */
export function intlLocale(c: LocaleConfig): string {
  return isTestLocale(c.code) ? c.caseLocale : c.code;
}

/** Compares "1.2.3" versions: negative if a < b. */
export function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}
