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
 * Content delivery (docs/41 §3.9): manifest + hashed packs from Hosting/CDN. Offline-first: the bundled pack
 * (`BundledContentService`) is always primary; the network is used only for packs missing from the bundle or
 * whose hash does not match, and for update checks. Every pack is verified with SHA-256.
 * A flag disabled at build time CANNOT be enabled remotely (docs/40 §3.10): remote config can only enable keys
 * in the `openableFlags` list; it can disable any flag.
 */

export interface FirebaseContentDeps {
  runtime: Runtime;
  bundled: BundledContentService;
  /** CDN root, e.g. `https://cdn.example.com`; no trailing slash. */
  cdnBase: string;
  /** Flag keys whose code ships in the bundle and that can be enabled remotely. */
  openableFlags?: readonly string[];
  /** Master switch: if `online.enabled` is false in `config/flags`, `flags()` disables everything. */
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

  /** Local flags + remote config (closed path: only disabling, and enabling those in the openable list). */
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

  /** `config/flags` is read (5 s limit); if it cannot be read, the last known values are kept. */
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
    if (toHex(sha256(dl.value)) !== entry.sha256) return sErr("invalid", "hash"); // placeholder + diagnostics (CNT-C02)
    this.fetched.set(name, dl.value);
    this.listeners.emit(name);
    return sOk({ name, bytes: dl.value });
  }

  onPackReady(listener: (name: string) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
