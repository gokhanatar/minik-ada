import type { LocaleConfig } from "./config";

/** Flat key -> ICU message dictionary (docs/45 §3.1: no nested objects). */
export type Messages = Readonly<Record<string, string>>;

export interface LocalePack {
  code: string;
  config: LocaleConfig;
  ui: Messages;
  content: Messages;
}

/** Translator note (docs/45 §3.3): `context`, `maxLen` in graphemes. */
export interface NoteEntry {
  context: string;
  maxLen: number;
  screenshot?: string;
  placeholders?: Record<string, string>;
  doNotTranslate?: string[];
}
export type Notes = Readonly<Record<string, NoteEntry>>;

export function isMessages(v: unknown): v is Messages {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  return Object.values(v).every((x) => typeof x === "string");
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Merges sharded files (`ui.json` + `ui/*.json`): the order belongs to the caller (legacy single
 * file first, shards by name). A non-object shard is returned as is so that validation catches it
 * as `messages_invalid` / L03. Undefined if there are no shards.
 */
export function mergeParts(parts: readonly unknown[]): unknown {
  const present = parts.filter((p) => p !== undefined);
  if (present.length <= 1) return present[0];
  const bad = present.find((p) => !isRecord(p));
  if (bad !== undefined) return bad;
  return Object.assign({}, ...present) as unknown;
}

/** Keys defined in more than one shard (key -> shard names); i18n:check counts them as errors. */
export function duplicateKeys(parts: ReadonlyArray<{ name: string; data: unknown }>): Map<string, string[]> {
  const seen = new Map<string, string[]>();
  for (const { name, data } of parts) {
    if (!isRecord(data)) continue;
    for (const k of Object.keys(data)) seen.set(k, [...(seen.get(k) ?? []), name]);
  }
  return new Map([...seen].filter(([, names]) => names.length > 1));
}
