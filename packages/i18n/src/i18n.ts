import { IntlMessageFormat } from "intl-messageformat";
import { intlLocale, isTestLocale, type LocaleConfig } from "./config";
import { FontManager, type FontLog } from "./fonts";
import type { PackLoader } from "./loader";
import type { LocalePack } from "./pack";
import { graphemeLength, graphemes, localeCssVars, lower, truncateGraphemes, upper } from "./text";

/**
 * i18n runtime (docs/45 §3.4, §3.10). `t(key, args)` uses a fallback chain:
 * requested language -> `fallbackLocale` -> reference (`tr`) -> empty string (the UI carries on with
 * the icon) + diagnostics. The language switches instantly in game; no restart.
 */

export type MessageArgs = Readonly<Record<string, string | number | Date>>;

/** Unicode bidi isolation (FSI ... PDI): an LTR name inside an RTL sentence keeps the order intact (docs/45 §3.9). */
const FSI = String.fromCharCode(0x2068);
const PDI = String.fromCharCode(0x2069);

class Catalog {
  private readonly compiled = new Map<string, IntlMessageFormat | null>();
  readonly locale: string;

  constructor(readonly pack: LocalePack) {
    this.locale = intlLocale(pack.config);
  }

  raw(key: string): string | undefined {
    return this.pack.ui[key] ?? this.pack.content[key];
  }

  format(key: string, args: MessageArgs | undefined): string | undefined {
    const msg = this.raw(key);
    if (msg === undefined) return undefined;
    if (msg === "") return "";
    let mf = this.compiled.get(key);
    if (mf === undefined) {
      try {
        mf = new IntlMessageFormat(msg, this.locale, undefined, { ignoreTag: true });
      } catch {
        mf = null;
      }
      this.compiled.set(key, mf);
    }
    if (!mf) return undefined;
    try {
      const out = mf.format(args ? isolate(args) : undefined);
      return typeof out === "string" ? out : Array.isArray(out) ? out.join("") : String(out);
    } catch {
      return undefined;
    }
  }
}

function isolate(args: MessageArgs): Record<string, string | number | Date> {
  const out: Record<string, string | number | Date> = {};
  for (const [k, v] of Object.entries(args)) out[k] = typeof v === "string" ? `${FSI}${v}${PDI}` : v;
  return out;
}

export type I18nLog = FontLog;

// The config schema validates the Intl options as a loose record; Intl checks them itself.
const numOpts = (c: LocaleConfig) => c.number as Intl.NumberFormatOptions;
const collOpts = (c: LocaleConfig) => c.collation as Intl.CollatorOptions;

export interface I18nOptions {
  loader: PackLoader;
  fonts?: FontManager;
  log?: I18nLog;
}

export class I18n {
  private cat: Catalog;
  private fallback: Catalog | null = null;
  private ref: Catalog | null;
  private readonly listeners = new Set<() => void>();
  private readonly missingSeen = new Set<string>();
  private nf: Intl.NumberFormat;
  private coll: Intl.Collator;
  private pr: Intl.PluralRules;
  private prOrd: Intl.PluralRules;
  missingCount = 0;

  private constructor(
    private readonly opts: I18nOptions,
    pack: LocalePack,
    ref: LocalePack | null,
  ) {
    this.cat = new Catalog(pack);
    this.ref = ref && ref.code !== pack.code ? new Catalog(ref) : null;
    this.nf = new Intl.NumberFormat(this.cat.locale, numOpts(pack.config));
    this.coll = new Intl.Collator(this.cat.locale, collOpts(pack.config));
    this.pr = new Intl.PluralRules(this.cat.locale);
    this.prOrd = new Intl.PluralRules(this.cat.locale, { type: "ordinal" });
  }

  /** If the requested language fails to load, opens with the reference language (docs/45 §5). */
  static async create(opts: I18nOptions & { locale: string }): Promise<I18n> {
    const loader = opts.loader;
    const refRes = await loader.load(loader.reference);
    if (!refRes.ok) throw new Error(`i18n: referans paket yüklenemedi (${refRes.code}: ${refRes.detail})`);
    const i = new I18n(opts, refRes.pack, refRes.pack);
    await opts.fonts?.activate(refRes.pack.code, refRes.pack.config.script, refRes.fonts);
    if (opts.locale !== loader.reference) await i.setLocale(opts.locale);
    return i;
  }

  get locale(): string {
    return this.cat.pack.code;
  }

  get config(): LocaleConfig {
    return this.cat.pack.config;
  }

  get dir(): "ltr" | "rtl" {
    return this.cat.pack.config.direction;
  }

  /** Root `lang` attribute (the correct locale for Han unification). */
  get lang(): string {
    return intlLocale(this.cat.pack.config);
  }

  available(): string[] {
    return this.opts.loader.available();
  }

  /** Switches the language; if it fails to load, the previous language stays and it returns false. */
  async setLocale(code: string): Promise<boolean> {
    if (code === this.locale) return true;
    const res = await this.opts.loader.load(code);
    if (!res.ok) {
      this.opts.log?.("i18n", "locale_load_failed", { code, reason: res.code });
      return false;
    }
    const cfg = res.pack.config;
    let fb: Catalog | null = null;
    if (cfg.fallbackLocale && cfg.fallbackLocale !== code && cfg.fallbackLocale !== this.opts.loader.reference) {
      const f = await this.opts.loader.load(cfg.fallbackLocale);
      if (f.ok) fb = new Catalog(f.pack);
    }
    // The old text stays visible until the new font is ready (no blank screen).
    await this.opts.fonts?.activate(code, cfg.script, res.fonts);
    if (!this.ref || this.ref.pack.code !== this.opts.loader.reference) {
      const r = await this.opts.loader.load(this.opts.loader.reference);
      this.ref = r.ok ? new Catalog(r.pack) : null;
    }
    this.cat = new Catalog(res.pack);
    this.fallback = fb;
    const loc = this.cat.locale;
    this.nf = new Intl.NumberFormat(loc, numOpts(cfg));
    this.coll = new Intl.Collator(loc, collOpts(cfg));
    this.pr = new Intl.PluralRules(loc);
    this.prOrd = new Intl.PluralRules(loc, { type: "ordinal" });
    this.missingSeen.clear();
    for (const fn of this.listeners) fn();
    return true;
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  has(key: string): boolean {
    return this.cat.raw(key) !== undefined || (this.fallback?.raw(key) ?? this.ref?.raw(key)) !== undefined;
  }

  t(key: string, args?: MessageArgs): string {
    const own = this.cat.format(key, args);
    if (own !== undefined) return own;
    const fb = this.fallback?.format(key, args);
    if (fb !== undefined) return fb;
    // In pseudo-locales, falling back to the reference would hide infrastructure bugs; leave it empty and count it.
    const ref = isTestLocale(this.locale) ? undefined : this.ref?.format(key, args);
    if (!this.missingSeen.has(key)) {
      this.missingSeen.add(key);
      this.missingCount++;
      this.opts.log?.("i18n", "missing_key", { key, locale: this.locale });
    }
    return ref ?? "";
  }

  upper(text: string): string {
    return upper(text, this.config.caseLocale);
  }

  lower(text: string): string {
    return lower(text, this.config.caseLocale);
  }

  number(n: number, opts?: Intl.NumberFormatOptions): string {
    return opts ? new Intl.NumberFormat(this.cat.locale, { ...numOpts(this.config), ...opts }).format(n) : this.nf.format(n);
  }

  /** Only for the Island Diary, the backup list and the parent panel (no in-game clock/duration, K15). */
  date(d: Date | number, preset: "short" | "long" = "short"): string {
    return new Intl.DateTimeFormat(this.cat.locale, (this.config.date[preset] ?? {}) as Intl.DateTimeFormatOptions).format(d);
  }

  plural(n: number, ordinal = false): Intl.LDMLPluralRule {
    return (ordinal ? this.prOrd : this.pr).select(n);
  }

  compare(a: string, b: string): number {
    return this.coll.compare(a, b);
  }

  sort<T>(items: readonly T[], key: (x: T) => string): T[] {
    return [...items].sort((a, b) => this.coll.compare(key(a), key(b)));
  }

  list(items: readonly string[]): string {
    return new Intl.ListFormat(this.cat.locale, this.config.listFormat).format(items);
  }

  graphemes(text: string): string[] {
    return graphemes(text, this.cat.locale);
  }

  graphemeLength(text: string): number {
    return graphemeLength(text, this.cat.locale);
  }

  /** Name length limit: base limit x `graphemeLimitFactor` (CJK 0.5). */
  graphemeLimit(base: number): number {
    return Math.max(1, Math.round(base * this.config.graphemeLimitFactor));
  }

  truncate(text: string, max: number): string {
    return truncateGraphemes(text, max, this.cat.locale);
  }

  cssVars(): Record<string, string> {
    return localeCssVars(this.config);
  }

  /** Applies `lang`, `dir` and the language factors to the root element. */
  applyTo(el: HTMLElement): void {
    el.lang = this.lang;
    el.dir = this.dir;
    for (const [k, v] of Object.entries(this.cssVars())) el.style.setProperty(k, v);
  }
}
