import type { I18n } from "@minik/i18n";

/**
 * Photo mode and share card strings (K17): the keys are in the shared locale pack (`locales/<code>/ui.json`).
 * Photo mode is set up before the shell UI; labels refresh when the locale pack is attached and when the locale changes.
 */
let i18n: I18n | null = null;
const listeners = new Set<() => void>();
const fire = () => listeners.forEach((fn) => fn());

export function bindPhotoI18n(x: I18n): void {
  i18n = x;
  x.onChange(fire);
  fire();
}

/** Called when the locale is attached / changed. */
export function onLangChange(fn: () => void): void {
  listeners.add(fn);
}

export function t(key: string, vars?: Record<string, string>): string | null {
  if (!i18n || !i18n.has(key)) return null;
  return i18n.t(key, vars);
}

/** Accessibility label: a missing key stays empty. */
export const label = (key: string): string => t(key) ?? "";
