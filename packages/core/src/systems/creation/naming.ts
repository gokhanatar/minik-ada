import type { ContentLookup } from "../../ports";
import { checkNameText, graphemeCount, tidyText } from "../../shared/name-filter";
import { NAME_MAX_GRAPHEMES } from "./model";

/**
 * Written name (docs/14 §3.14, docs/33): at most 24 graphemes; the filter itself lives in the shared pure module
 * (`shared/name-filter`, docs/32 §3.5) and blueprint names and imports use the same one.
 */

export { graphemeCount };

export function normalizeName(s: string): string {
  return tidyText(s);
}

export type NameCheck = { ok: true; name: string } | { ok: false; code: "empty" | "too_long" | "bad_char" | "no_letter" | "too_many_digits" | "mixed_script" | "name_blocked" };

export function checkName(raw: string, content: ContentLookup): NameCheck {
  const r = checkNameText(raw, content, NAME_MAX_GRAPHEMES);
  return r.ok ? { ok: true, name: r.text } : { ok: false, code: r.code };
}
