import type { ContentLookup } from "../ports";
import type { Rng } from "./rng";

/**
 * Word picker (docs/32 §3.4, plan §3.12): in Kid Mode, 1 adjective + 1 noun instead of free text.
 * The pool is a content rule (`word-picker`: `{ adjectives, nouns, pairBlock? }`); words are IDs
 * (`nick.adj.<isim>_nn`, `nick.noun.<isim>_nn`) and an **ID pair** is stored rather than text: each
 * device displays it in its own language. The display pattern is an ICU key in the language pack (`{adj} {noun}`).
 */

export interface PickerPool {
  adjectives: readonly string[];
  nouns: readonly string[];
  /** Pairs that are harmless alone but read as inappropriate side by side. */
  pairBlock: readonly (readonly [string, string])[];
}

export const PICKER_TEMPLATE_KEY = "ui.name.picker";
const ADJ = /^nick\.adj\.[a-z0-9_]+_\d{2}$/;
const NOUN = /^nick\.noun\.[a-z0-9_]+_\d{2}$/;

const EMPTY: PickerPool = { adjectives: [], nouns: [], pairBlock: [] };

export function pickerPool(content: ContentLookup): PickerPool {
  const r = content.rule<{ adjectives?: unknown; nouns?: unknown; pairBlock?: unknown }>("word-picker");
  if (!r) return EMPTY;
  const ids = (v: unknown, re: RegExp) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && re.test(x)) : []);
  const pairs = Array.isArray(r.pairBlock)
    ? r.pairBlock.filter((p): p is [string, string] => Array.isArray(p) && p.length === 2 && typeof p[0] === "string" && typeof p[1] === "string")
    : [];
  return { adjectives: ids(r.adjectives, ADJ), nouns: ids(r.nouns, NOUN), pairBlock: pairs };
}

/** i18n key of the word. */
export const pickerWordKey = (id: string) => `${id}.name`;

export function isPickerPair(pool: PickerPool, adj: string, noun: string): boolean {
  if (!pool.adjectives.includes(adj) || !pool.nouns.includes(noun)) return false;
  return !pool.pairBlock.some(([a, n]) => a === adj && n === noun);
}

/** "Zar" ("Dice") button: an unblocked pair from the deterministic generator (null if the pool is empty). */
export function pickerRoll(pool: PickerPool, rng: Rng): [string, string] | null {
  const total = pool.adjectives.length * pool.nouns.length;
  if (total === 0) return null;
  const start = rng.int(total);
  for (let k = 0; k < total; k++) {
    const i = (start + k) % total;
    const adj = pool.adjectives[Math.floor(i / pool.nouns.length)]!;
    const noun = pool.nouns[i % pool.nouns.length]!;
    if (isPickerPair(pool, adj, noun)) return [adj, noun];
  }
  return null;
}

/** Format in the save: two IDs separated by a single space (name field; `nameStatus = picker_ok`). */
export const pickerText = (adj: string, noun: string) => `${adj} ${noun}`;

export function parsePickerText(text: string): [string, string] | null {
  const parts = text.split(" ");
  if (parts.length !== 2 || !ADJ.test(parts[0]!) || !NOUN.test(parts[1]!)) return null;
  return [parts[0]!, parts[1]!];
}

/** ICU pattern and placeholder keys for the UI. */
export function pickerLabel(text: string): { key: string; args: { adj: string; noun: string } } | null {
  const p = parsePickerText(text);
  return p ? { key: PICKER_TEMPLATE_KEY, args: { adj: pickerWordKey(p[0]), noun: pickerWordKey(p[1]) } } : null;
}
