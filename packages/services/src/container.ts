import type { ImportContent, Storage } from "@minik/core";
import { LocalAccountService, type AccountService } from "./account";
import { LocalRingAnalytics, NullAnalytics, type Analytics } from "./analytics";
import { NullEntitlementService, type EntitlementService } from "./entitlement";
import { LocalModerationService, type ModerationService, type WordFilter } from "./moderation";
import { BundledContentService, type ContentManifest, type RemoteContentService } from "./remote-content";
import { LocalSocialService, type SocialService, type Visit } from "./social";
import { NullSyncService, type SyncService } from "./sync";

/**
 * Service registry (docs/46 §3.8 DI): a plain typed record; the single composition root is `apps/game/src/bootstrap.ts`.
 * In 1.0 everything is Local/Null; in 1.5 only this record changes (plan §7.10), and the UI and core know only the interface.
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
  /** false if the parent turned off the "on-device usage log" (docs/43 §3.7). */
  analyticsEnabled?: boolean;
  /** Real store implementation (separate work item); an empty implementation if not provided. */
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
