import type { ImportContent } from "@minik/core";
import type { AccountLinkProfile } from "@minik/schema";
import {
  BundledContentService,
  LocalModerationService,
  LocalRingAnalytics,
  LocalSocialService,
  MemoryEntitlementCache,
  NullAnalytics,
  type Analytics,
  type EntitlementCache,
  type EntitlementService,
  type LocalServicesDeps,
  type Services,
} from "@minik/services";
import { FirebaseAccountService } from "./account";
import { FirstPartyAnalytics } from "./analytics";
import { ConsentCache } from "./consent";
import { FirebaseEntitlementService } from "./entitlement";
import { FirebaseModerationService } from "./moderation";
import type { ParentIdentitySource, Runtime } from "./ports";
import { CdnContentService } from "./remote-content";
import { FirebaseSocialService } from "./social";
import { FirebaseSyncService, type SyncDevice } from "./sync";

/**
 * Composition (docs/46 §3.8 DI): the SAME inputs as `createLocalServices` + the Firebase runtime.
 * The returned record has the same shape as `Services`; the game only swaps the record (plan §7.10).
 * Online surfaces sit behind the consent gate; without consent they fall back to Local/Null behavior.
 */

export interface FirebaseServicesDeps extends LocalServicesDeps {
  runtime: Runtime;
  parentIdentity: ParentIdentitySource;
  device: SyncDevice;
  content: ImportContent;
  /**
   * New server profile fields (age band, nickname, emblem, coarse country): the age screen's result goes to the server FROM
   * HERE (no date of birth anywhere). If not provided, `accountLink` cannot create a new profile (`profile_required`).
   */
  profile?: () => AccountLinkProfile;
  /** A verified parent gate profile is "adult"; otherwise "child". */
  band?: () => "child" | "adult";
  /** The parent's "send anonymous usage data" switch (off by default). */
  analyticsUpload?: () => boolean;
  /** Random, resettable anonymous analytics identity. */
  iid?: () => string;
  cdnBase: string;
  /** Flag keys whose code ships in the bundle and that can be enabled remotely. */
  openableFlags?: readonly string[];
  entitlementCache?: EntitlementCache;
  store?: EntitlementService;
  appVersion?: string;
  platform?: "ios" | "android" | "web";
}

export interface FirebaseServices extends Services {
  account: FirebaseAccountService;
  sync: FirebaseSyncService;
  social: FirebaseSocialService;
  entitlements: FirebaseEntitlementService;
  content: CdnContentService;
  moderation: FirebaseModerationService;
  /** Once at launch: consent cache, listeners, remote flags. Non-blocking; errors never stop the game. */
  start(): Promise<void>;
  dispose(): void;
}

export function createFirebaseServices(d: FirebaseServicesDeps): FirebaseServices {
  const rt = d.runtime;
  const consent = new ConsentCache();
  const playerId = () => account.getLocalIdentity().playerId;

  const account: FirebaseAccountService = new FirebaseAccountService({
    runtime: rt,
    playerId: d.playerId,
    deviceId: d.deviceId,
    parentIdentity: d.parentIdentity,
    consent,
    ...(d.profile ? { profile: d.profile } : {}),
    ...(d.onDeleteProfile ? { onDeleteProfile: d.onDeleteProfile } : {}),
    ...(d.onExport ? { onExport: d.onExport } : {}),
  });

  const localModeration = new LocalModerationService(d.wordFilter);
  const moderation = new FirebaseModerationService({ runtime: rt, local: localModeration, playerId });

  const localSocial = new LocalSocialService({
    content: d.content,
    contentVersion: d.contentVersion,
    samples: d.samples,
    nameFilter: (t) => localModeration.allowsLocal(t, d.locale),
    ...(d.onVisit ? { onVisit: d.onVisit } : {}),
  });
  const social = new FirebaseSocialService({
    runtime: rt,
    consent,
    local: localSocial,
    playerId,
    content: d.content,
    contentVersion: d.contentVersion,
    ...(d.onVisit ? { onVisit: d.onVisit } : {}),
  });

  const sync = new FirebaseSyncService({
    runtime: rt,
    consent,
    device: d.device,
    content: d.content,
    contentVersion: d.contentVersion,
    ...(d.appVersion ? { appVersion: d.appVersion } : {}),
    ...(d.platform ? { platform: d.platform } : {}),
  });

  const entitlements = new FirebaseEntitlementService({
    runtime: rt,
    playerId,
    cache: d.entitlementCache ?? new MemoryEntitlementCache(),
    ...((d.store ?? d.entitlements) ? { store: (d.store ?? d.entitlements)! } : {}),
  });

  const content = new CdnContentService({
    runtime: rt,
    bundled: new BundledContentService({ manifest: d.manifest, readPack: d.readPack, ...(d.flags ? { flags: d.flags } : {}) }),
    cdnBase: d.cdnBase,
    ...(d.openableFlags ? { openableFlags: d.openableFlags } : {}),
  });

  const inner: Analytics = d.analyticsEnabled === false ? new NullAnalytics() : new LocalRingAnalytics(d.storage ?? null);
  const analytics = new FirstPartyAnalytics({
    runtime: rt,
    inner,
    uploadAllowed: () => (d.analyticsUpload?.() ?? false) && consent.current().state === "granted",
    band: d.band ?? (() => "child"),
    iid: d.iid ?? (() => "anon"),
  });

  return {
    account,
    sync,
    social,
    entitlements,
    content,
    moderation,
    analytics,
    async start() {
      account.start();
      try {
        if (rt.auth.uid() !== null) await account.getConsent();
      } catch {
        // If consent cannot be read, online surfaces stay off.
      }
      social.start();
      await entitlements.start().catch(() => {});
      await content.refreshFlags().catch(() => {});
    },
    dispose() {
      account.dispose();
      social.dispose();
      entitlements.dispose();
    },
  };
}
