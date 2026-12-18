import type { Log } from "@minik/core";
import { browserFontHost, FontManager, globSource, I18n, matchLocale, PackLoader } from "@minik/i18n";

/**
 * Locale packs are discovered from the `locales/<code>/` folders (docs/45 §3.1): new folder =
 * new language, no code change. Packs are lazy-loaded; font files arrive as URLs.
 */
const packs = import.meta.glob([
  "../../../../locales/*/locale.config.json",
  "../../../../locales/*/ui.json",
  "../../../../locales/*/ui/*.json",
  "../../../../locales/*/content.json",
  "../../../../locales/*/content/*.json",
  "../../../../locales/*/fonts/fonts.json",
]);
const fontUrls = import.meta.glob("../../../../locales/*/fonts/*.woff2", { query: "?url", import: "default", eager: true }) as Record<string, string>;

export const APP_VERSION = "1.0.0";

export interface I18nSetup {
  /** Locale setting in the save (`"auto"` = device language). */
  saved: string;
  /** Developer build: pseudo-locales enabled, `?lang=` overrides. */
  dev: boolean;
  override: string | null;
  log: Log;
}

export async function createI18n({ saved, dev, override, log }: I18nSetup): Promise<I18n> {
  const source = globSource(packs, fontUrls);
  const loader = new PackLoader({ source, appVersion: APP_VERSION, includeTestLocales: dev });
  const fonts = new FontManager({
    host: browserFontHost(),
    resolveUrl: (code, file) => source.assetUrl?.(code, `fonts/${file}`) ?? null,
    log: (sys, ev, data) => log.event(sys, ev, data),
  });
  const available = loader.available();
  const wanted = override && available.includes(override) ? override : saved !== "auto" && available.includes(saved) ? saved : matchLocale(navigator.languages ?? [navigator.language], available);
  return I18n.create({ loader, fonts, locale: wanted, log: (sys, ev, data) => log.event(sys, ev, data) });
}
