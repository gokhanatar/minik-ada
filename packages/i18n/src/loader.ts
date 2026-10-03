import { compareSemver, configConsistency, isTestLocale, LocaleConfigSchema, TEST_LOCALES, type LocaleConfig } from "./config";
import type { FontsManifest } from "./fonts";
import { isMessages, mergeParts, type LocalePack } from "./pack";
import { makePseudoPack } from "./pseudo";

/**
 * Dil paketi yükleyici (docs/45 §3.1). Yeni dil = `locales/<kod>/` klasörü; kod değişmez.
 * IO yapmaz: dosyaları çağıranın verdiği `PackSource` okur (Vite glob, Node fs, bellek).
 */

/** `ui`, `content`, `notes`: eski tek dosya + `<dosya>/*.json` parçaları birleşik okunur. */
export type PackFile = "locale.config" | "ui" | "content" | "notes" | "fonts";

/** Parçalanabilen dosyalar: `locales/<kod>/<dosya>.json` ve `locales/<kod>/<dosya>/<parça>.json`. */
export const SPLIT_FILES = ["ui", "content", "notes"] as const;

export interface PackSource {
  /** Kaynakta bulunan paket klasörleri. */
  codes(): string[];
  /** Parçalı dosyalarda birleşik sözlük döner (eski tek dosya önce, parçalar ada göre). */
  read(code: string, file: PackFile): Promise<unknown>;
  /** Paket içi varlığın (yazı tipi dosyası) URL'si; yoksa null. */
  assetUrl?(code: string, path: string): string | null;
}

const FILE_RE = /locales\/([^/]+)\/(?:(locale\.config|ui|content|notes|fonts\/fonts)|(ui|content|notes)\/([^/]+))\.json$/;

/**
 * Vite `import.meta.glob("<kök>/locales/**\/*.json")` sonucundan kaynak. Anahtarlar yol,
 * değerler tembel yükleyici (modül varsayılan dışa aktarımı JSON'dur).
 */
export function globSource(modules: Record<string, () => Promise<unknown>>, assets: Record<string, string> = {}): PackSource {
  const files = new Map<string, Array<{ order: string; load: () => Promise<unknown> }>>();
  const codes = new Set<string>();
  for (const [path, load] of Object.entries(modules)) {
    const m = FILE_RE.exec(path.replace(/\\/g, "/"));
    if (!m) continue;
    const file = m[2] ? (m[2] === "fonts/fonts" ? "fonts" : m[2]) : m[3]!;
    // Eski tek dosya ("") parçalardan önce sıralanır.
    const order = m[2] ? "" : `/${m[4]!}`;
    const key = `${m[1]}/${file}`;
    files.set(key, [...(files.get(key) ?? []), { order, load }].sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0)));
    if (file === "locale.config") codes.add(m[1]!);
  }
  const assetByKey = new Map<string, string>();
  for (const [path, url] of Object.entries(assets)) {
    const m = /locales\/([^/]+)\/(.+)$/.exec(path.replace(/\\/g, "/"));
    if (m) assetByKey.set(`${m[1]}/${m[2]}`, url);
  }
  return {
    codes: () => [...codes].sort(),
    async read(code, file) {
      const list = files.get(`${code}/${file}`);
      if (!list) return undefined;
      const mods = await Promise.all(list.map((f) => f.load()));
      return mergeParts(mods.map((mod) => (mod && typeof mod === "object" && "default" in mod ? (mod as { default: unknown }).default : mod)));
    },
    assetUrl: (code, path) => assetByKey.get(`${code}/${path}`) ?? null,
  };
}

/** Bellekteki paketler (testler, araçlar). */
export function memorySource(packs: Record<string, Partial<Record<PackFile, unknown>>>): PackSource {
  return {
    codes: () => Object.keys(packs).filter((c) => packs[c]?.["locale.config"] !== undefined).sort(),
    read: async (code, file) => packs[code]?.[file],
  };
}

export type LoadErrorCode = "not_found" | "config_invalid" | "app_too_old" | "messages_invalid";
export type LoadResult = { ok: true; pack: LocalePack; fonts: FontsManifest | null } | { ok: false; code: LoadErrorCode; detail: string };

export interface LoaderOptions {
  source: PackSource;
  appVersion: string;
  /** Sahte diller (geliştirici/CI derlemesi); yayında kapalı. */
  includeTestLocales: boolean;
  /** Anahtar kümesinin doğruluk kaynağı. */
  reference?: string;
}

export class PackLoader {
  readonly reference: string;
  private readonly cache = new Map<string, Promise<LoadResult>>();

  constructor(private readonly opts: LoaderOptions) {
    this.reference = opts.reference ?? "tr";
  }

  get source(): PackSource {
    return this.opts.source;
  }

  /** Seçilebilir diller: kaynak klasörleri (+ açıksa sahte diller). Sahte klasör kapalıyken gizlenir. */
  available(): string[] {
    const codes = this.opts.source.codes().filter((c) => this.opts.includeTestLocales || !isTestLocale(c));
    if (this.opts.includeTestLocales) for (const t of TEST_LOCALES) if (!codes.includes(t)) codes.push(t);
    return codes;
  }

  load(code: string): Promise<LoadResult> {
    let p = this.cache.get(code);
    if (!p) {
      p = this.loadUncached(code);
      this.cache.set(code, p);
      // Başarısız yükleme önbellekte kalmaz (paket sonradan düzeltilebilir).
      void p.then((r) => {
        if (!r.ok) this.cache.delete(code);
      });
    }
    return p;
  }

  private async loadUncached(code: string): Promise<LoadResult> {
    const src = this.opts.source;
    if (!src.codes().includes(code)) {
      if (this.opts.includeTestLocales && isTestLocale(code) && code !== this.reference) {
        const ref = await this.load(this.reference);
        if (!ref.ok) return ref;
        return { ok: true, pack: makePseudoPack(code, ref.pack), fonts: null };
      }
      return { ok: false, code: "not_found", detail: code };
    }
    const rawConfig = await src.read(code, "locale.config");
    const parsed = LocaleConfigSchema.safeParse(rawConfig);
    if (!parsed.success) return { ok: false, code: "config_invalid", detail: parsed.error.message };
    const config: LocaleConfig = parsed.data;
    const incons = configConsistency(config);
    if (incons.length) return { ok: false, code: "config_invalid", detail: incons.join("; ") };
    if (config.code !== code) return { ok: false, code: "config_invalid", detail: `code ${config.code} != klasör ${code}` };
    if (compareSemver(config.minAppVersion, this.opts.appVersion) > 0) {
      return { ok: false, code: "app_too_old", detail: `${config.minAppVersion} > ${this.opts.appVersion}` };
    }
    const [ui, content, fonts] = await Promise.all([src.read(code, "ui"), src.read(code, "content"), src.read(code, "fonts")]);
    const uiM = ui === undefined ? {} : ui;
    const contentM = content === undefined ? {} : content;
    if (!isMessages(uiM) || !isMessages(contentM)) return { ok: false, code: "messages_invalid", detail: code };
    return { ok: true, pack: { code, config, ui: uiM, content: contentM }, fonts: isFontsManifest(fonts) ? fonts : null };
  }
}

function isFontsManifest(v: unknown): v is FontsManifest {
  return typeof v === "object" && v !== null && Array.isArray((v as { families?: unknown }).families);
}

/**
 * Cihaz dillerini paket listesiyle eşler (docs/45 §3.1): tam eşleşme, sonra dil öneki;
 * eşleşme yoksa referans dil.
 */
export function matchLocale(device: readonly string[], available: readonly string[], reference = "tr"): string {
  const avail = available.filter((c) => !isTestLocale(c));
  const lower = new Map(avail.map((c) => [c.toLowerCase(), c]));
  for (const d of device) {
    const exact = lower.get(d.toLowerCase());
    if (exact) return exact;
  }
  for (const d of device) {
    const lang = d.toLowerCase().split("-")[0]!;
    const hit = avail.find((c) => c.toLowerCase().split("-")[0] === lang);
    if (hit) return hit;
  }
  return avail.includes(reference) ? reference : (avail[0] ?? reference);
}
