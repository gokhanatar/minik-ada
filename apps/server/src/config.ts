/**
 * Server constants (docs/40 s3.9-3.10, docs/29 s3.10, docs/33 s3.5-3.6, docs/42 s3.5).
 * They must match the lists in the rules files (firestore.rules, storage.rules);
 * `test/rules-parity.test.ts` checks this.
 */

export const FUNCTIONS_REGION = "europe-west1";

// Age bands and consent policy come from a SINGLE source (client, server, fake server): packages/schema/src/age-policy.ts.
export { AGE_BANDS, AUDIENCE_MODES, type AgeBand, type AudienceMode } from "@minik/schema";

export const VISIBILITIES = ["private", "friends", "public"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/** Closed sticker set (docs/29 s3.10). No free text. */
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

/** Four illustrated report options (docs/33 s3.5). */
export const REPORT_CATEGORIES = ["offensive", "bothering", "impersonation", "other"] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];
export const REPORT_TARGET_TYPES = ["island", "plan", "profile", "showcase"] as const;

/** Feature keys in the consent record (docs/33 s4). */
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

/** Verifiable parental consent (VPC): a pending session expires after 7 days (docs/29 s3.6). */
export const VPC = { sessionTtlMs: 7 * 86_400_000 } as const;

export const MS = { sec: 1000, min: 60_000, hour: 3_600_000, day: 86_400_000 } as const;

/** Rate limits: fixed window per profile (docs/33 s3.6, docs/29 s3.8/s3.10). */
export const RATE_LIMITS = {
  syncBegin: { limit: 30, windowMs: MS.hour },
  planPublish: { limit: 5, windowMs: MS.day },
  /** Showcase submissions (blueprint or photo): 3 per day (the per-week cap is separate: `SHOWCASE_PER_WEEK`). */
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

/** Deletion windows (docs/33 s3.12). */
export const DELETION = { graceMs: 30 * MS.day, immediateMs: 72 * MS.hour, backupPurgeMs: 60 * MS.day } as const;

/** Data retention periods (docs/33 s4); scheduled cleanup uses these. */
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
  /** Decision records (moderation queue decision, decision, appeal, audit log): 1 year (docs/33 §3.11). */
  moderationRecordsMs: 365 * MS.day,
  /** Showcase item: stays readable in the archive after its publishing week ends; deleted at the end of this period (52 weeks). */
  showcaseArchiveMs: 364 * MS.day,
  /** Showcase sticker: same lifetime as the item, at most 180 days (docs/33 sticker rule). */
  showcaseReactionMs: 180 * MS.day,
  /** Firestore TTL background margin: scheduled cleanup is primary, TTL is only a safety net if the job fails (cleanup + this margin). */
  ttlGraceMs: 7 * MS.day,
} as const;

/** Report thresholds and weights (docs/33 s3.5). */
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

/** Plausibility limits (docs/40 s3.6). Updated together with the content version. */
export interface PlausibilityLimits {
  maxAs: number;
  maxParcels(as: number): number;
  /** Detail Points budget per AS. */
  detailBudget(as: number): number;
  maxObjects: number;
  maxPearls: number;
  /** Maximum Coins earn rate per second (coarse upper bound). */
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

/** Pearl packs (docs/25). Consumable: delivery = a single ledger entry. */
export const PEARL_PACKS: Readonly<Record<string, number>> = {
  "iap.inci.small_01": 80,
  "iap.inci.medium_01": 200,
  "iap.inci.large_01": 450,
};

export const PRODUCT_ID = /^iap\.[a-z0-9]+\.[a-z0-9_]+_[0-9]{2}$/;

/** Filter categories treated as severe: automatic hiding and priority queue (docs/33 s3.5). */
export const SEVERE_FILTER_CATEGORIES = ["sexual", "hate", "threat", "pii", "contact"] as const;
