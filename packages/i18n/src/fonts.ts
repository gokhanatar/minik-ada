import type { Script } from "./config";

/**
 * Betik başına yazı tipi yöneticisi (docs/45 §3.5–3.6). Yalnızca seçili dilin paket yazı
 * tipleri yüklenir (CJK yalnızca o dil seçilince); aynı anda en çok bir betiğin yazı tipleri
 * + Latin çekirdek bellekte kalır. 3 sn'de yüklenemezse sistem yazı tipiyle devam edilir.
 */

export interface FontFileDecl {
  family: string;
  role: string[];
  /** `locales/<kod>/fonts/` altına göre dosya adı. */
  file: string;
  weight?: string;
  style?: string;
  unicodeRange?: string;
  features?: Record<string, number>;
  hash?: string;
  license?: string;
}

export interface FontsManifest {
  families: FontFileDecl[];
  coreSubset?: boolean;
  slices?: FontFileDecl[];
}

export interface FontHandle {
  readonly family: string;
}

/** Tarayıcı `FontFace` / `document.fonts` soyutlaması (testte sahte). */
export interface FontHost {
  create(family: string, url: string, descriptors: { weight?: string; style?: string; unicodeRange?: string; featureSettings?: string }): FontHandle;
  load(h: FontHandle): Promise<void>;
  add(h: FontHandle): void;
  delete(h: FontHandle): void;
}

/** core `Log.event` ile aynı biçim: sistem, olay, veri (serbest metin yok). */
export type FontLog = (sys: string, ev: string, data?: Record<string, string | number | boolean>) => void;

export interface FontManagerOptions {
  host: FontHost | null;
  resolveUrl: (code: string, file: string) => string | null;
  timeoutMs?: number;
  log?: FontLog;
}

export type FontActivation = "loaded" | "fallback" | "none";

export class FontManager {
  private readonly loaded = new Map<string, { script: Script; handles: FontHandle[] }>();
  private active: string | null = null;

  constructor(private readonly opts: FontManagerOptions) {}

  /** Yüklü yazı tipi olan dil kodları (test ve tanılama). */
  loadedLocales(): string[] {
    return [...this.loaded.keys()].sort();
  }

  async activate(code: string, script: Script, manifest: FontsManifest | null): Promise<FontActivation> {
    const host = this.opts.host;
    let result: FontActivation = "none";
    if (host && manifest && manifest.families.length && !this.loaded.has(code)) {
      const handles: FontHandle[] = [];
      for (const f of manifest.families) {
        const url = this.opts.resolveUrl(code, f.file);
        if (!url) {
          this.opts.log?.("i18n", "font_missing", { code, file: f.file });
          continue;
        }
        const desc: { weight?: string; style?: string; unicodeRange?: string; featureSettings?: string } = {};
        if (f.weight) desc.weight = f.weight;
        if (f.style) desc.style = f.style;
        if (f.unicodeRange) desc.unicodeRange = f.unicodeRange;
        if (f.features) desc.featureSettings = Object.entries(f.features).map(([k, v]) => `"${k}" ${v}`).join(", ");
        handles.push(host.create(f.family, url, desc));
      }
      const ok = await withTimeout(Promise.all(handles.map((h) => host.load(h))), this.opts.timeoutMs ?? 3000);
      if (ok) {
        for (const h of handles) host.add(h);
        this.loaded.set(code, { script, handles });
        result = "loaded";
      } else {
        this.opts.log?.("i18n", "font_timeout", { code });
        result = "fallback";
      }
    } else if (this.loaded.has(code)) {
      result = "loaded";
    }
    this.active = code;
    this.release(host);
    return result;
  }

  /** Etkin dil ve Latin çekirdek dışındaki yazı tiplerini bırakır. */
  private release(host: FontHost | null): void {
    if (!host) return;
    for (const [code, entry] of [...this.loaded]) {
      if (code === this.active || entry.script === "latin") continue;
      for (const h of entry.handles) host.delete(h);
      this.loaded.delete(code);
    }
  }
}

async function withTimeout(p: Promise<unknown>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
  });
  try {
    return await Promise.race([p.then(() => true as const, () => false as const), timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** Tarayıcı uygulaması; `FontFace` yoksa null (eski WebView, Node). */
export function browserFontHost(): FontHost | null {
  if (typeof FontFace === "undefined" || typeof document === "undefined" || !document.fonts) return null;
  return {
    create(family, url, d) {
      const desc: FontFaceDescriptors = {};
      if (d.weight) desc.weight = d.weight;
      if (d.style) desc.style = d.style;
      if (d.unicodeRange) desc.unicodeRange = d.unicodeRange;
      if (d.featureSettings) desc.featureSettings = d.featureSettings;
      return new FontFace(family, `url(${url})`, desc);
    },
    load: async (h) => {
      await (h as FontFace).load();
    },
    add: (h) => {
      document.fonts.add(h as FontFace);
    },
    delete: (h) => {
      document.fonts.delete(h as FontFace);
    },
  };
}
