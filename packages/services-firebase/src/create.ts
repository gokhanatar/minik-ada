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
 * Bileşim (docs/46 §3.8 DI): `createLocalServices` ile AYNI girdiler + Firebase çalışma zamanı.
 * Dönen kayıt `Services` ile aynı şekildedir; oyun yalnızca kaydı değiştirir (plan §7.10).
 * Çevrim içi yüzeyler onay kapısı arkasındadır; onay yoksa Local/Null davranışına döner.
 */

export interface FirebaseServicesDeps extends LocalServicesDeps {
  runtime: Runtime;
  parentIdentity: ParentIdentitySource;
  device: SyncDevice;
  content: ImportContent;
  /**
   * Yeni sunucu profili alanları (yaş bandı, takma ad, amblem, kaba ülke): yaş ekranının sonucu BURADAN sunucuya gider
   * (doğum tarihi hiçbir yerde yok). Sağlanmazsa `accountLink` yeni profil oluşturamaz (`profile_required`).
   */
  profile?: () => AccountLinkProfile;
  /** Doğrulanmış ebeveyn kapısı profili "adult"; aksi "child". */
  band?: () => "child" | "adult";
  /** Ebeveyn "anonim kullanım bilgisi gönder" anahtarı (varsayılan kapalı). */
  analyticsUpload?: () => boolean;
  /** Rastgele, sıfırlanabilir anonim analitik kimliği. */
  iid?: () => string;
  cdnBase: string;
  /** Pakette kodu bulunan ve uzaktan açılabilen bayrak anahtarları. */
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
  /** Açılışta bir kez: onay önbelleği, dinleyiciler, uzak bayraklar. Bloklamaz; hata oyunu durdurmaz. */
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
        // Onay okunamazsa çevrim içi yüzeyler kapalı kalır.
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
