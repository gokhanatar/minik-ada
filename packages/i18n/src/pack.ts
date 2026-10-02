import type { LocaleConfig } from "./config";

/** Düz anahtar -> ICU mesajı sözlüğü (docs/45 §3.1: iç içe nesne yok). */
export type Messages = Readonly<Record<string, string>>;

export interface LocalePack {
  code: string;
  config: LocaleConfig;
  ui: Messages;
  content: Messages;
}

/** Çevirmen notu (docs/45 §3.3): `context`, grafem cinsinden `maxLen`. */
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
