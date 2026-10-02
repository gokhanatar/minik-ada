import type { ContentLookup } from "../ports";
import type { Rng } from "./rng";

/**
 * Kelime seçici (docs/32 §3.4, plan §3.12): Çocuk Modunda serbest metin yerine 1 sıfat + 1 isim.
 * Havuz içerik kuralıdır (`word-picker`: `{ adjectives, nouns, pairBlock? }`); kelimeler kimliktir
 * (`nick.adj.<isim>_nn`, `nick.noun.<isim>_nn`) ve metin değil **kimlik çifti** saklanır: her
 * cihaz kendi dilinde gösterir. Gösterim kalıbı dil paketindeki ICU anahtarıdır (`{adj} {noun}`).
 */

export interface PickerPool {
  adjectives: readonly string[];
  nouns: readonly string[];
  /** Tek başına zararsız ama yan yana uygunsuz okunan çiftler. */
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

/** Kelimenin i18n anahtarı. */
export const pickerWordKey = (id: string) => `${id}.name`;

export function isPickerPair(pool: PickerPool, adj: string, noun: string): boolean {
  if (!pool.adjectives.includes(adj) || !pool.nouns.includes(noun)) return false;
  return !pool.pairBlock.some(([a, n]) => a === adj && n === noun);
}

/** "Zar" düğmesi: belirleyici üreteçten engelsiz bir çift (havuz boşsa null). */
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

/** Kayıttaki biçim: iki kimlik, tek boşlukla (ad alanı; `nameStatus = picker_ok`). */
export const pickerText = (adj: string, noun: string) => `${adj} ${noun}`;

export function parsePickerText(text: string): [string, string] | null {
  const parts = text.split(" ");
  if (parts.length !== 2 || !ADJ.test(parts[0]!) || !NOUN.test(parts[1]!)) return null;
  return [parts[0]!, parts[1]!];
}

/** Arayüz için ICU kalıbı ve yer tutucu anahtarları. */
export function pickerLabel(text: string): { key: string; args: { adj: string; noun: string } } | null {
  const p = parsePickerText(text);
  return p ? { key: PICKER_TEMPLATE_KEY, args: { adj: pickerWordKey(p[0]), noun: pickerWordKey(p[1]) } } : null;
}
