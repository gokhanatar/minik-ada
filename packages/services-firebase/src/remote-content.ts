import { sha256, toHex } from "@minik/core";
import {
  Listeners,
  sErr,
  sOk,
  type BundledContentService,
  type ContentManifest,
  type EventWindow,
  type PackEntry,
  type PackHandle,
  type RemoteContentService,
  type ServiceResult,
  type UpdateInfo,
  type Unsubscribe,
} from "@minik/services";
import { guarded, isObj, str } from "./errors";
import type { Runtime } from "./ports";
import { paths } from "./wire";

/**
 * İçerik teslimi (docs/41 §3.9): manifest + hash'li paketler Hosting/CDN'den. Çevrimdışı önce:
 * gömülü paket (`BundledContentService`) her zaman birincil; ağ yalnızca gömülüde olmayan veya
 * hash'i tutmayan paketler ve güncelleme denetimi için kullanılır. Her paket SHA-256 ile doğrulanır.
 * Derleme zamanında kapalı bayrak uzaktan AÇILAMAZ (docs/40 §3.10): uzak yapılandırma yalnızca
 * `openableFlags` listesindeki anahtarları açabilir; her bayrağı kapatabilir.
 */

export interface FirebaseContentDeps {
  runtime: Runtime;
  bundled: BundledContentService;
  /** CDN kökü, ör. `https://cdn.example.com`; sonunda eğik çizgi yok. */
  cdnBase: string;
  /** Pakette kodu bulunan ve uzaktan açılabilen bayrak anahtarları. */
  openableFlags?: readonly string[];
  /** Ana şalter: `config/flags` içinde `online.enabled` false ise `flags()` hepsini kapatır. */
  killSwitchKey?: string;
}

function parseManifest(x: unknown): ContentManifest | null {
  if (!isObj(x) || typeof x["contentVersion"] !== "string" || !Array.isArray(x["packs"])) return null;
  const packs: PackEntry[] = [];
  for (const p of x["packs"]) {
    if (!isObj(p) || typeof p["name"] !== "string" || typeof p["sha256"] !== "string") return null;
    packs.push(p as unknown as PackEntry);
  }
  const m: ContentManifest = { contentVersion: x["contentVersion"], packs };
  if (typeof x["minAppVersion"] === "string") m.minAppVersion = x["minAppVersion"];
  if (Array.isArray(x["events"])) m.events = x["events"] as EventWindow[];
  return m;
}

export class CdnContentService implements RemoteContentService {
  private readonly listeners = new Listeners<string>();
  private remote: ContentManifest | null = null;
  private remoteFlags: Readonly<Record<string, boolean>> = {};
  private readonly fetched = new Map<string, Uint8Array>();

  constructor(private readonly d: FirebaseContentDeps) {
    d.bundled.onPackReady((n) => this.listeners.emit(n));
  }

  capabilities() {
    return { remote: true };
  }
  getManifest(): ContentManifest {
    return this.d.bundled.getManifest();
  }
  getEventCalendar(): EventWindow[] {
    return this.remote?.events ?? this.d.bundled.getEventCalendar();
  }

  /** Yerel bayraklar + uzak yapılandırma (kapalı yol: yalnızca kapatma, açılabilir listedekileri açma). */
  flags(): Readonly<Record<string, boolean>> {
    const local = this.d.bundled.flags();
    const kill = this.d.killSwitchKey ?? "online";
    if (this.remoteFlags[kill] === false) return Object.fromEntries(Object.keys(local).map((k) => [k, false]));
    const out: Record<string, boolean> = { ...local };
    const openable = new Set(this.d.openableFlags ?? []);
    for (const [k, v] of Object.entries(this.remoteFlags)) {
      if (!(k in local)) continue;
      if (v === false) out[k] = false;
      else if (v === true && openable.has(k)) out[k] = true;
    }
    return out;
  }

  /** `config/flags` okunur (5 sn sınır); okunamazsa son bilinen değerler korunur. */
  async refreshFlags(): Promise<ServiceResult<void>> {
    const r = await guarded(() => this.d.runtime.docs.get(paths.configFlags));
    if (!r.ok) return r;
    const flags: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(r.value ?? {})) if (typeof v === "boolean") flags[k] = v;
    this.remoteFlags = flags;
    return sOk(undefined);
  }

  private base(cv: string): string {
    return `${this.d.cdnBase}/content/${cv}`;
  }

  async checkForUpdates(): Promise<ServiceResult<UpdateInfo>> {
    const cfg = await guarded(() => this.d.runtime.docs.get(paths.configContent));
    if (!cfg.ok) return cfg;
    const cv = str(cfg.value?.["contentVersion"]);
    if (!cv) return sOk({ available: false });
    const here = this.d.bundled.getManifest();
    if (cv === here.contentVersion) return sOk({ available: false });
    const m = await guarded(() => this.d.runtime.fetchJson(`${this.base(cv)}/manifest.json`), 10_000);
    if (!m.ok) return m;
    const manifest = parseManifest(m.value);
    if (!manifest || manifest.contentVersion !== cv) return sErr("invalid", "manifest");
    this.remote = manifest;
    return sOk({ available: true });
  }

  async ensurePack(name: string): Promise<ServiceResult<PackHandle>> {
    const cached = this.fetched.get(name);
    if (cached) return sOk({ name, bytes: cached });
    const bundled = await this.d.bundled.ensurePack(name);
    if (bundled.ok) return bundled;
    const entry = this.remote?.packs.find((p) => p.name === name);
    if (!entry || !this.remote) return bundled;
    const url = `${this.d.cdnBase}/content/${this.remote.contentVersion}/packs/${entry.sha256}.pack`;
    const dl = await guarded(() => this.d.runtime.fetchBytes(url), 30_000);
    if (!dl.ok) return dl;
    if (toHex(sha256(dl.value)) !== entry.sha256) return sErr("invalid", "hash"); // yer tutucu + tanılama (CNT-C02)
    this.fetched.set(name, dl.value);
    this.listeners.emit(name);
    return sOk({ name, bytes: dl.value });
  }

  onPackReady(listener: (name: string) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
