import { configConsistency, intlLocale, isTestLocale, LocaleConfigSchema, type LocaleConfig } from "./config";
import { branchIssues, literals, longestRendering, nestingDepth, parseMessage, placeholders, type PlaceholderKind } from "./icu";
import { isMessages, type Messages, type Notes } from "./pack";
import { graphemeLength } from "./text";

/**
 * Locale pack validator (docs/45 §3.14). `error` breaks the build, `warn` is a warning.
 * Implemented codes: L01–L06, L08–L10, L15–L17. L07 (glyphs), L14 (audio), L18 (icon flag),
 * L19 (word lists) are added once the related assets arrive.
 */

export type IssueCode = "L01" | "L02" | "L03" | "L04" | "L05" | "L06" | "L08" | "L09" | "L10" | "L15" | "L16" | "L17";
export interface Issue {
  code: IssueCode;
  level: "error" | "warn";
  locale: string;
  key?: string;
  message: string;
}

export interface PackInput {
  code: string;
  config: unknown;
  ui: unknown;
  content: unknown;
}

export interface ReferenceInput {
  ui: Messages;
  content: Messages;
  notes?: Notes;
}

export interface ValidateOptions {
  /** Release candidate: extra keys (L02) become errors. */
  release?: boolean;
  /** Name keys of the content definitions (L15). */
  requiredContentKeys?: readonly string[];
}

/** K19: emoji and ornamental symbol ranges (same as scripts/check-symbols.mjs). */
const SYMBOLS = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2460}-\u{24FF}\u{2500}-\u{27BF}\u{2900}-\u{297F}\u{2B00}-\u{2BFF}]/u;
const VS16 = String.fromCharCode(0xfe0f);

/** Banned character: symbol range, emoji variation selector, control characters other than tab/newline. */
export function hasForbiddenChar(s: string): boolean {
  if (SYMBOLS.test(s) || s.includes(VS16)) return true;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if ((c < 0x20 && c !== 0x09 && c !== 0x0a && c !== 0x0d) || c === 0x7f) return true;
  }
  return false;
}
/** Secondary label target of `ui.icon.*` (docs/45 §8). */
export const ICON_LABEL_MAX = 14;

function sample(name: string): string {
  // Sample value substituted for a placeholder: 4 graphemes (e.g. a number or a short name).
  return name.length > 0 ? "0000" : "";
}

export function validatePack(pack: PackInput, ref: ReferenceInput, opts: ValidateOptions = {}): Issue[] {
  const issues: Issue[] = [];
  const code = pack.code;
  const isRef = ref.ui === pack.ui && ref.content === pack.content;
  const test = isTestLocale(code);
  const push = (c: IssueCode, level: "error" | "warn", message: string, key?: string) => {
    const i: Issue = { code: c, level, locale: code, message };
    if (key !== undefined) i.key = key;
    issues.push(i);
  };

  // L10: configuration.
  let config: LocaleConfig | null = null;
  const parsed = LocaleConfigSchema.safeParse(pack.config);
  if (!parsed.success) {
    for (const e of parsed.error.issues) push("L10", "error", `locale.config: ${e.path.join(".") || "(kök)"}: ${e.message}`);
  } else {
    config = parsed.data;
    if (config.code !== code) push("L10", "error", `locale.config code "${config.code}" klasör adıyla aynı değil`);
    for (const m of configConsistency(config)) push("L10", "error", `locale.config: ${m}`);
  }
  const loc = config ? intlLocale(config) : code;
  let pluralCats: readonly string[] = ["other"];
  let ordinalCats: readonly string[] = ["other"];
  try {
    pluralCats = new Intl.PluralRules(loc).resolvedOptions().pluralCategories;
    ordinalCats = new Intl.PluralRules(loc, { type: "ordinal" }).resolvedOptions().pluralCategories;
  } catch {
    push("L10", "error", `Intl yerel verisi yok: ${loc}`);
  }

  for (const file of ["ui", "content"] as const) {
    const msgs = pack[file];
    const refMsgs = ref[file];
    if (!isMessages(msgs)) {
      push("L03", "error", `${file}.json düz anahtar -> dizgi sözlüğü değil`);
      continue;
    }
    // L01 / L02.
    for (const k of Object.keys(refMsgs)) if (!(k in msgs)) push("L01", "error", `${file}.json: eksik anahtar`, k);
    for (const k of Object.keys(msgs)) if (!(k in refMsgs)) push("L02", opts.release ? "error" : "warn", `${file}.json: referansta olmayan anahtar`, k);

    for (const [k, v] of Object.entries(msgs)) {
      if (hasForbiddenChar(v)) push("L08", "error", "yasak karakter (emoji/sembol/denetim)", k);
      if (v === "") continue;
      const p = parseMessage(v);
      if (!p.ok) {
        push("L03", "error", `ICU sözdizimi: ${p.error}`, k);
        continue;
      }
      // L04: placeholder name and type match the reference.
      const refV = refMsgs[k];
      if (!isRef && refV !== undefined && refV !== "") {
        const rp = parseMessage(refV);
        if (rp.ok) {
          const mismatch = diffPlaceholders(placeholders(rp.ast), placeholders(p.ast));
          if (mismatch) push("L04", "error", `yer tutucu uyuşmazlığı: ${mismatch}`, k);
        }
      }
      // L05.
      for (const b of branchIssues(p.ast, pluralCats, ordinalCats)) {
        push("L05", "error", b.kind === "no_other" ? `{${b.arg}} için other dalı yok` : `{${b.arg}} için "${b.detail}" çoğul kategorisi eksik (${loc})`, k);
      }
      if (nestingDepth(p.ast) > 2) push("L05", "error", "plural/select en çok 2 düzey iç içe olabilir", k);
      // L06: maximum length in graphemes (the expansion margin in the long pseudo-locale is intentional).
      if (code !== "pseudo-long") {
        const note = ref.notes?.[k];
        const max = note?.maxLen ?? (k.startsWith("ui.icon.") ? ICON_LABEL_MAX : undefined);
        if (max !== undefined) {
          const len = graphemeLength(longestRendering(p.ast, sample, (s) => graphemeLength(s, loc)), loc);
          if (len > max) push("L06", "error", `uzunluk ${len} > maxLen ${max}`, k);
        }
      }
      // L17: whitespace and quotes.
      const lits = literals(p.ast);
      if (/^\s|\s$/.test(v) || lits.some((l) => / {2}/.test(l))) push("L17", "warn", "baştaki/sondaki ya da çift boşluk", k);
      if (lits.some((l) => l.includes('"'))) push("L17", "warn", "düz tırnak yerine yerel tırnak kullan", k);
      // L16: may be untranslated.
      if (!isRef && !test && refV !== undefined && refV === v && !(ref.notes?.[k]?.doNotTranslate?.length)) {
        push("L16", "warn", "referansla aynı değer", k);
      }
    }
  }

  // L09: translator note (checked only in the reference pack; notes belong to the reference).
  if (isRef && ref.notes) {
    for (const k of [...Object.keys(ref.ui), ...Object.keys(ref.content)]) {
      const n = ref.notes[k];
      if (!n || !n.context || typeof n.maxLen !== "number") push("L09", "error", "notes.json kaydı eksik (context, maxLen)", k);
    }
  }

  // L15: name key of every content definition.
  if (opts.requiredContentKeys && isMessages(pack.content)) {
    const content = pack.content;
    for (const k of opts.requiredContentKeys) if (!(k in content)) push("L15", "error", "içerik ad anahtarı yok", k);
  }
  return issues;
}

function diffPlaceholders(a: Map<string, PlaceholderKind | "mixed">, b: Map<string, PlaceholderKind | "mixed">): string | null {
  const out: string[] = [];
  for (const [n, kind] of a) {
    const other = b.get(n);
    if (other === undefined) out.push(`{${n}} yok`);
    else if (other !== kind) out.push(`{${n}} türü ${other} (beklenen ${kind})`);
  }
  for (const n of b.keys()) if (!a.has(n)) out.push(`{${n}} fazla`);
  return out.length ? out.join(", ") : null;
}

export function hasErrors(issues: readonly Issue[]): boolean {
  return issues.some((i) => i.level === "error");
}
