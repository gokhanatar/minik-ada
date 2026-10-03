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

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Parçalı dosyaları birleştirir (`ui.json` + `ui/*.json`): sıra çağırana aittir (eski tek dosya
 * önce, parçalar ada göre). Nesne olmayan parça olduğu gibi döner ki doğrulama onu
 * `messages_invalid` / L03 olarak yakalasın. Hiç parça yoksa undefined.
 */
export function mergeParts(parts: readonly unknown[]): unknown {
  const present = parts.filter((p) => p !== undefined);
  if (present.length <= 1) return present[0];
  const bad = present.find((p) => !isRecord(p));
  if (bad !== undefined) return bad;
  return Object.assign({}, ...present) as unknown;
}

/** Birden çok parçada tanımlı anahtarlar (anahtar -> parça adları); i18n:check hata sayar. */
export function duplicateKeys(parts: ReadonlyArray<{ name: string; data: unknown }>): Map<string, string[]> {
  const seen = new Map<string, string[]>();
  for (const { name, data } of parts) {
    if (!isRecord(data)) continue;
    for (const k of Object.keys(data)) seen.set(k, [...(seen.get(k) ?? []), name]);
  }
  return new Map([...seen].filter(([, names]) => names.length > 1));
}
