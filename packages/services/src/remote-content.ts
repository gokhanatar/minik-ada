import { sha256, toHex } from "@minik/core";
import { Listeners, now, sErr, sOk, type ServiceResult, type Unsubscribe } from "./result";

/**
 * Content delivery (docs/41 §3.9). 1.0 `BundledContentService`: all packs are inside the app, the hash is
 * verified on first use; no network. In 1.5, `CdnContentService` reads the same manifest format.
 */

export interface PackEntry {
  name: string;
  sha256: string;
  count?: number;
  kind?: "core" | "theme" | "event" | "locale" | "paid";
  required?: boolean;
}

export interface EventWindow {
  id: string;
  from: string;
  to: string;
}

export interface ContentManifest {
  contentVersion: string;
  minAppVersion?: string;
  packs: PackEntry[];
  events?: EventWindow[];
}

export interface PackHandle {
  name: string;
  bytes: Uint8Array;
}

export interface UpdateInfo {
  available: boolean;
}

export interface RemoteContentService {
  capabilities(): { remote: boolean };
  /** Synchronous; in memory at launch (CNT-C01). */
  getManifest(): ContentManifest;
  ensurePack(name: string): Promise<ServiceResult<PackHandle>>;
  checkForUpdates(): Promise<ServiceResult<UpdateInfo>>;
  getEventCalendar(): EventWindow[];
  /** Local feature flags (`flags.json`); in 1.5 remote config feeds the same keys. */
  flags(): Readonly<Record<string, boolean>>;
  onPackReady(listener: (name: string) => void): Unsubscribe;
}

export interface BundledContentDeps {
  manifest: ContentManifest;
  /** Pack bytes in the app bundle (local asset loader). */
  readPack: (name: string) => Promise<Uint8Array | null>;
  flags?: Readonly<Record<string, boolean>>;
}

export class BundledContentService implements RemoteContentService {
  private readonly listeners = new Listeners<string>();
  private readonly verified = new Map<string, Uint8Array>();

  constructor(private readonly deps: BundledContentDeps) {}

  capabilities() {
    return { remote: false };
  }
  getManifest(): ContentManifest {
    return this.deps.manifest;
  }

  /** If the hash does not match, the pack is ignored (placeholder + diagnostics, CNT-C02); the game goes on. */
  async ensurePack(name: string): Promise<ServiceResult<PackHandle>> {
    const cached = this.verified.get(name);
    if (cached) return sOk({ name, bytes: cached });
    const entry = this.deps.manifest.packs.find((p) => p.name === name);
    if (!entry) return sErr("not_found", name);
    let bytes: Uint8Array | null;
    try {
      bytes = await this.deps.readPack(name);
    } catch {
      bytes = null;
    }
    if (!bytes) return sErr("not_found", name);
    if (toHex(sha256(bytes)) !== entry.sha256) return sErr("invalid", "hash");
    this.verified.set(name, bytes);
    this.listeners.emit(name);
    return sOk({ name, bytes });
  }

  checkForUpdates(): Promise<ServiceResult<UpdateInfo>> {
    return now(sOk({ available: false }));
  }
  getEventCalendar(): EventWindow[] {
    return this.deps.manifest.events ?? [];
  }
  flags(): Readonly<Record<string, boolean>> {
    return this.deps.flags ?? {};
  }
  onPackReady(listener: (name: string) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
