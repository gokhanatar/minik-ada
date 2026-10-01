import type { ImportContent, Storage } from "@minik/core";
import { LocalAccountService, type AccountService } from "./account";
import { LocalRingAnalytics, NullAnalytics, type Analytics } from "./analytics";
import { NullEntitlementService, type EntitlementService } from "./entitlement";
import { LocalModerationService, type ModerationService, type WordFilter } from "./moderation";
import { BundledContentService, type ContentManifest, type RemoteContentService } from "./remote-content";
import { LocalSocialService, type SocialService, type Visit } from "./social";
import { NullSyncService, type SyncService } from "./sync";

/**
 * Servis kaydı (docs/46 §3.8 DI): düz tipli kayıt; tek bileşim kökü `apps/game/src/bootstrap.ts`.
 * 1.0'da hepsi Local/Null; 1.5'te yalnızca bu kayıt değişir (plan §7.10), UI ve core arayüzü bilir.
 */
export interface Services {
  account: AccountService;
  sync: SyncService;
  social: SocialService;
  entitlements: EntitlementService;
  content: RemoteContentService;
  moderation: ModerationService;
  analytics: Analytics;
}

export interface LocalServicesDeps {
  playerId: string;
  deviceId: string;
  locale: string;
  content: ImportContent;
  contentVersion: string;
  manifest: ContentManifest;
  readPack: (name: string) => Promise<Uint8Array | null>;
  samples: readonly { id: string; bytes: Uint8Array }[];
  storage?: Storage;
  wordFilter?: WordFilter;
  /** Ebeveyn "cihaz içi kullanım günlüğü"nü kapattıysa false (docs/43 §3.7). */
  analyticsEnabled?: boolean;
  /** Gerçek mağaza uygulaması (başka işte); verilmezse boş uygulama. */
  entitlements?: EntitlementService;
  flags?: Readonly<Record<string, boolean>>;
  onVisit?: (visit: Visit) => void;
  onDeleteProfile?: () => void;
  onExport?: () => void;
}

export function createLocalServices(d: LocalServicesDeps): Services {
  const moderation = new LocalModerationService(d.wordFilter);
  return {
    account: new LocalAccountService({
      playerId: d.playerId,
      deviceId: d.deviceId,
      ...(d.onDeleteProfile ? { onDeleteProfile: d.onDeleteProfile } : {}),
      ...(d.onExport ? { onExport: d.onExport } : {}),
    }),
    sync: new NullSyncService(),
    social: new LocalSocialService({
      content: d.content,
      contentVersion: d.contentVersion,
      samples: d.samples,
      nameFilter: (t) => moderation.allowsLocal(t, d.locale),
      ...(d.onVisit ? { onVisit: d.onVisit } : {}),
    }),
    entitlements: d.entitlements ?? new NullEntitlementService(),
    content: new BundledContentService({ manifest: d.manifest, readPack: d.readPack, ...(d.flags ? { flags: d.flags } : {}) }),
    moderation,
    analytics: d.analyticsEnabled === false ? new NullAnalytics() : new LocalRingAnalytics(d.storage ?? null),
  };
}
