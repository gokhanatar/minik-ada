import type { ContentLookup } from "../../ports";
import { checkNameText, graphemeCount, tidyText } from "../../shared/name-filter";
import { NAME_MAX_GRAPHEMES } from "./model";

/**
 * Yazılı ad (docs/14 §3.14, docs/33): en çok 24 grafem; süzgecin kendisi ortak saf modüldedir
 * (`shared/name-filter`, docs/32 §3.5) ve plan adı, içe aktarma da aynısını kullanır.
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
