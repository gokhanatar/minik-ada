import tr from "./i18n-tr.json";

/**
 * Foto modu ve paylaşım kartı metinleri (K17): yalnızca anahtar -> dil paketi. Ortak i18n paketi
 * gelene dek yerel Türkçe tablo; değişkenler yalın `{ad}` yer tutucusudur (cümle birleştirme yok).
 */
const TABLE: Readonly<Record<string, string>> = tr;

export function t(key: string, vars?: Record<string, string>): string | null {
  const s = TABLE[key];
  if (s === undefined) return null;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => vars?.[k] ?? "");
}

/** Erişilebilirlik etiketi: eksik anahtar boş kalır. */
export const label = (key: string): string => t(key) ?? "";
