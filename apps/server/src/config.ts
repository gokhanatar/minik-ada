/**
 * Sunucu sabitleri (docs/40 s3.9-3.10, docs/29 s3.10, docs/33 s3.5-3.6, docs/42 s3.5).
 * Kurallar dosyalarindaki (firestore.rules, storage.rules) listelerle AYNI olmalidir;
 * `test/rules-parity.test.ts` bunu denetler.
 */

export const FUNCTIONS_REGION = "europe-west1";

// Yas bantlari ve izin politikasi TEK kaynaktan (istemci, sunucu, sahte sunucu): packages/schema/src/age-policy.ts.
export { AGE_BANDS, AUDIENCE_MODES, type AgeBand, type AudienceMode } from "@minik/schema";

export const VISIBILITIES = ["private", "friends", "public"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/** Kapali cikartma kumesi (docs/29 s3.10). Serbest metin yok. */
export const STICKER_IDS = [
  "social.sticker.heart_01",
  "social.sticker.cozy_01",
  "social.sticker.funny_01",
  "social.sticker.beautiful_01",
  "social.sticker.unusual_01",
  "social.sticker.clap_01",
  "social.sticker.star_01",
  "social.sticker.wave_01",
] as const;

/** Dort resimli sikayet secenegi (docs/33 s3.5). */
export const REPORT_CATEGORIES = ["offensive", "bothering", "impersonation", "other"] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];
export const REPORT_TARGET_TYPES = ["island", "plan", "profile", "showcase"] as const;

/** Onay kaydindaki ozellik anahtarlari (docs/33 s4). */
export const CONSENT_FEATURES = ["cloudSave", "friendsVisit", "receiveStickers", "publishPlans"] as const;
export type ConsentFeature = (typeof CONSENT_FEATURES)[number];

export const LIMITS = {
  profilesPerAccount: 4,
  saveMaxBytes: 6 * 1024 * 1024,
  planMaxBytes: 64 * 1024,
  snapshotMaxBytes: 4 * 1024 * 1024,
  historyKeep: 3,
  friendCapChild: 50,
  friendCapAdult: 100,
  pendingRequestCap: 10,
  reportNoteMax: 200,
} as const;

/** Dogrulanabilir ebeveyn izni (VPC): bekleyen oturum 7 gunde duser (docs/29 s3.6). */
export const VPC = { sessionTtlMs: 7 * 86_400_000 } as const;

export const MS = { sec: 1000, min: 60_000, hour: 3_600_000, day: 86_400_000 } as const;

/** Hiz sinirlari: profil basina sabit pencere (docs/33 s3.6, docs/29 s3.8/s3.10). */
export const RATE_LIMITS = {
  syncBegin: { limit: 30, windowMs: MS.hour },
  planPublish: { limit: 5, windowMs: MS.day },
  /** Vitrin gönderimi (plan ya da fotoğraf): günde 3 (hafta başına üst sınır ayrıca `SHOWCASE_PER_WEEK`). */
  showcaseSubmit: { limit: 3, windowMs: MS.day },
  showcaseReact: { limit: 30, windowMs: MS.day },
  snapshotPublish: { limit: 1, windowMs: 10 * MS.min },
  stickerPerVisit: { limit: 3, windowMs: MS.day },
  stickerPerHostPerDay: { limit: 3, windowMs: MS.day },
  pairingCreate: { limit: 10, windowMs: MS.hour },
  parentCodeAttempt: { limit: 5, windowMs: MS.hour },
  report: { limit: 10, windowMs: MS.day },
  purchaseVerify: { limit: 30, windowMs: MS.hour },
  exportData: { limit: 2, windowMs: MS.day },
  deletionRequest: { limit: 5, windowMs: MS.day },
  analytics: { limit: 24, windowMs: MS.day },
} as const;
export type RateLimitName = keyof typeof RATE_LIMITS;

export const PAIRING = { tokenTtlMs: 120 * MS.sec, parentCodeTtlMs: 48 * MS.hour, requestTtlMs: 14 * MS.day, parentCodeLength: 8 } as const;

export const ACCOUNT_AGE_MIN = { planPublishMs: 7 * MS.day, publicSubmitMs: 14 * MS.day } as const;

/** Silme pencereleri (docs/33 s3.12). */
export const DELETION = { graceMs: 30 * MS.day, immediateMs: 72 * MS.hour, backupPurgeMs: 60 * MS.day } as const;

/** Veri saklama sureleri (docs/33 s4); zamanlanmis temizlik bunlari kullanir. */
export const RETENTION = {
  visitsMs: 30 * MS.day,
  reactionsMs: 180 * MS.day,
  conflictMs: 30 * MS.day,
  incomingMs: 1 * MS.day,
  idempotencyMs: 24 * MS.hour,
  exportMs: 7 * MS.day,
  reviewImagesMs: 90 * MS.day,
  reportsMs: 365 * MS.day,
  deviceIdleMs: 180 * MS.day,
  pairingMs: 1 * MS.day,
  pendingMs: 7 * MS.day,
  analyticsMs: 30 * MS.day,
  /** Karar kayıtları (moderasyon kuyruğu kararı, karar, itiraz, denetim günlüğü): 1 yıl (docs/33 §3.11). */
  moderationRecordsMs: 365 * MS.day,
  /** Vitrin öğesi: yayın haftası bittikten sonra arşivde okunur kalır; bu süre sonunda silinir (52 hafta). */
  showcaseArchiveMs: 364 * MS.day,
  /** Vitrin çıkartması: öğeyle aynı ömür, en çok 180 gün (docs/33 çıkartma kuralı). */
  showcaseReactionMs: 180 * MS.day,
  /** Firestore TTL arka plan payı: zamanlanmış temizlik birincil, TTL yalnızca işin aksaması halinde ağ (temizlik + bu pay). */
  ttlGraceMs: 7 * MS.day,
} as const;

/** Sikayet esikleri ve agirliklari (docs/33 s3.5). */
export const REPORT_RULES = {
  publicWindowMs: 24 * MS.hour,
  publicDistinctReporters: 3,
  newAccountAgeMs: 7 * MS.day,
  newAccountWeight: 0.5,
  lowHitRateWeight: 0.25,
  lowHitRateBelow: 0.2,
  hitRateSample: 20,
  perReporterDaily: 10,
} as const;

/** Makulluk sinirlari (docs/40 s3.6). Icerik surumuyle birlikte guncellenir. */
export interface PlausibilityLimits {
  maxAs: number;
  maxParcels(as: number): number;
  /** AS basina Detay Puani butcesi. */
  detailBudget(as: number): number;
  maxObjects: number;
  maxPearls: number;
  /** Saniyede en cok Sikke kazanim hizi (kaba ust sinir). */
  maxCoinPerSec: number;
  launchAtMs: number;
  clockSkewMs: number;
  pearlCurrencyId: string;
  softCurrencyId: string;
}

export const DEFAULT_PLAUSIBILITY: PlausibilityLimits = {
  maxAs: 40,
  maxParcels: () => 144,
  detailBudget: (as) => 2_000 + as * 1_500,
  maxObjects: 20_000,
  maxPearls: 2_000,
  maxCoinPerSec: 50,
  launchAtMs: Date.UTC(2026, 0, 1),
  clockSkewMs: 2 * MS.day,
  pearlCurrencyId: "cur.premium.inci_01",
  softCurrencyId: "cur.soft.sikke_01",
};

/** Inci paketleri (docs/25). Tuketilebilir: teslim = deftere tek kayit. */
export const PEARL_PACKS: Readonly<Record<string, number>> = {
  "iap.inci.small_01": 80,
  "iap.inci.medium_01": 200,
  "iap.inci.large_01": 450,
};

export const PRODUCT_ID = /^iap\.[a-z0-9]+\.[a-z0-9_]+_[0-9]{2}$/;

/** Agir sayilan suzgec kategorileri: otomatik gizleme ve oncelikli kuyruk (docs/33 s3.5). */
export const SEVERE_FILTER_CATEGORIES = ["sexual", "hate", "threat", "pii", "contact"] as const;
