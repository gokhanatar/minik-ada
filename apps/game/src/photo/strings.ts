import type { I18n } from "@minik/i18n";

/**
 * Foto modu ve paylaşım kartı metinleri (K17): anahtarlar ortak dil paketindedir (`locales/<kod>/ui.json`).
 * Foto modu kabuk UI'dan önce kurulur; dil paketi bağlanınca ve dil değişince etiketler yenilenir.
 */
let i18n: I18n | null = null;
const listeners = new Set<() => void>();
const fire = () => listeners.forEach((fn) => fn());

export function bindPhotoI18n(x: I18n): void {
  i18n = x;
  x.onChange(fire);
  fire();
}

/** Dil bağlandığında / değiştiğinde çağrılır. */
export function onLangChange(fn: () => void): void {
  listeners.add(fn);
}

export function t(key: string, vars?: Record<string, string>): string | null {
  if (!i18n || !i18n.has(key)) return null;
  return i18n.t(key, vars);
}

/** Erişilebilirlik etiketi: eksik anahtar boş kalır. */
export const label = (key: string): string => t(key) ?? "";
