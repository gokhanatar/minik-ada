import type { SaveMetaWire } from "@minik/schema";
import type { ModerationQueueDoc } from "./shared/moderation-queue";
import type { AgeBand, ConsentFeature, ReportCategory, Visibility } from "./config";

/** Zaman alanlari sunucu belgelerinde ms tamsayidir; istemci yazimlarinda Timestamp gelir (`toMs`). */
export type Ms = number;

export interface AccountDoc {
  profiles: string[];
  locale: string;
  policyVersion: string;
  createdAt: Ms;
  deletion: { state: "none" | "requested"; requestId: string | null };
}

export interface ConsentDoc {
  state: "none" | "pending_verification" | "granted" | "revoked" | "reconsent_required";
  features: Partial<Record<ConsentFeature, boolean>>;
  policyVersion: string;
  method: string;
  at: Ms;
  /** Dogrulanmis azami kapsam (VPC sonucu ya da kisinin kendi onayi); `consentScopes` bunun icinde ac/kapa yapar. */
  approved?: Partial<Record<ConsentFeature, boolean>>;
  /** Bekleyen VPC oturumu (`pending_verification`); webhook bununla eslesir. */
  vpcSessionId?: string;
  vpcExpiresAt?: Ms;
  vpcUrl?: string | null;
  /** Ebeveynden istenen kapsamlar (bekleme sirasinda). */
  requested?: Partial<Record<ConsentFeature, boolean>>;
}

export type Trust = "verified" | "plausible" | "flagged" | "unverified";

export interface PlayerDoc {
  ownerUid: string;
  ageBand: AgeBand;
  createdAt: Ms;
  trust: Trust;
  flags: Record<string, boolean>;
  visibility: Visibility;
  deleted?: boolean;
  /** Kaba ulke (ISO alfa-2): yalnizca ebeveyn izni esigi icin (age-policy); yoksa en muhafazakar esik. */
  country?: string;
}

export interface ProfileCard {
  nick: { adjId: string; nounId: string };
  emblem: [number, number, number];
  snapshotVer: number;
  thumbPath: string | null;
  /** Yalnizca yetiskin bandinda: ad suzgecinden gecmis serbest takma ad (ADR 0010). */
  nickText?: string;
}

/** `players/{p}/private/save` (docs/40 §3.7): `SaveMeta` (tel sozlesmesi) + depolama alanlari. */
export interface SaveMetaDoc extends SaveMetaWire {
  storagePath: string;
  updatedAt: Ms;
  history: Array<{ seq: number; deviceId: string; storagePath: string }>;
}

export interface DeviceDoc {
  platform: "ios" | "android" | "web";
  lastSeq: number;
  lastAckSeq: number;
  syncState: "ok" | "conflict";
  lastSyncAt: Ms;
  /** Istemci sozlesmesi (packages/services-firebase wire.ts): son bilet istegi ve yukleme sonucu. */
  lastRequestId?: string;
  lastResult?: "promoted" | "equal" | "conflict" | "rejected";
  lastError?: string;
  /** Son bilet: beklenen `seq` ve checksum (docs/40 s3.4 adim 2); yukleme bunlara karsi dogrulanir. */
  ticketSeq?: number;
  ticketChecksum?: string;
}

export type FriendStatus = "pending_parent" | "active" | "blocked";
export interface FriendDoc {
  playerId: string;
  addedVia: "qr" | "code";
  status: FriendStatus;
  at: Ms;
}

export type FriendRequestState = "paired_unconfirmed" | "pending_parent" | "active" | "declined" | "expired";
export interface FriendRequestDoc {
  fromPlayerId: string;
  toPlayerId: string;
  via: "qr" | "code";
  state: FriendRequestState;
  parentOk: { from: boolean; to: boolean };
  /**
   * Her tarafın onayını veren hesap (`uid`): ebeveyn izni gereken tarafta etkinleştirme, onayın o profilin SAHİBİ ve
   * doğrulanmış ebeveyn izni olan hesaptan geldiğini yeniden denetler (savunma katmanı; yalnız sunucu yazar).
   */
  approvedBy?: { from?: string; to?: string };
  createdAt: Ms;
  expiresAt: Ms;
}

export interface PairingDoc {
  hostPlayerId: string;
  /** Eslesme belirtecinin ozeti; ham belirtec saklanmaz. */
  tokenHash: string;
  mark: [number, number, number];
  guestPlayerId: string | null;
  state: "open" | "redeemed" | "confirmed" | "expired";
  expiresAt: Ms;
}

export interface ParentCodeDoc {
  playerId: string;
  expiresAt: Ms;
  used: boolean;
}

export interface ReactionDoc {
  fromPlayerId: string;
  toPlayerId: string;
  stickerId: string;
  cell: number;
  targetUid?: number;
  state: "new" | "collected";
  createdAt: unknown;
  createdAtMs?: Ms;
  /** `stickerLeave` cagrilabilir islemi olusturdu ve kendisi isledi; tetikleyici yeniden islemez (kota iki kez harcanmaz). Kurallar bu alana izin vermez: istemci yazamaz. */
  viaCallable?: true;
}

export interface VisitDoc {
  visitorId: string;
  hostId: string;
  snapshotVer: number;
  at: unknown;
  createdAtMs?: Ms;
}

export type ReviewStatus = "pending" | "approved" | "rejected" | "hidden";
export interface PublishedPlanDoc {
  ownerId: string;
  planId: string;
  name: { text?: string };
  nameStatus: "approved" | "pending" | "rejected";
  storagePath: string;
  hash: string;
  budget: { parts: number; flat: number };
  status: ReviewStatus;
  audience: "friends" | "public";
  publishedAt: Ms;
  /** Yalnızca `rejected`: sunucu ret kodu (`planRejectKind` ile kategoriye çevrilir; ham kod istemciye gitmez). Moderatör reddinde yok. */
  reason?: string;
  /** Keşfet kategorisi (kapalı küme, `PLAN_CATEGORIES`); yüklemede istenir, bilinmeyen -> `decor`. */
  category?: string;
  /** Moderatör küratörlü seçkisi (Keşfet) ve "çocuklara uygun" işareti (13 altı yalnız bunları görür). Yalnız `moderationCurate` yazar. */
  curated?: boolean;
  kidSafe?: boolean;
}

/**
 * Haftalık tema vitrini girdisi (B5, ADR 0010): `showcaseEntries/{entryId}`. Puan, sıralama, oy sayısı alanı YOKTUR (kural testi).
 * `plan` türü kendi onaylı planına başvurur; `photo` türü Storage'da `showcase/{entryId}/photo.jpg` (yalnız onaylıyken).
 */
export interface ShowcaseEntryDoc {
  ownerId: string;
  /** Sürekli hafta indeksi (`weekOfMs`, UTC pazartesi). */
  week: number;
  kind: "plan" | "photo";
  planId?: string;
  storagePath?: string;
  hash?: string;
  bytes?: number;
  status: ReviewStatus;
  audience: "friends" | "public";
  publishedAt: Ms;
  reason?: string;
  /** Sahibin yaş bandı (kitle kararı için yayın anındaki bant). */
  ownerBand: AgeBand;
  curated?: boolean;
  kidSafe?: boolean;
  /** Firestore TTL (Timestamp'e adaptörde çevrilir): hafta sonu + arşiv süresi + pay. */
  expireAt?: Ms;
}

/** Vitrin tepkisi (`showcaseEntries/{id}/stickers/{viewerPid}`): öğe başına izleyici başına tek hazır çıkartma; sayı hiçbir yerde gösterilmez. */
export interface ShowcaseReactionDoc {
  fromPlayerId: string;
  sticker: number;
  at: Ms;
}

export interface IslandMetaDoc {
  snapshotVer: number;
  storagePath: string;
  visibility: Visibility;
  status: ReviewStatus;
  contentVersion: string;
  publishedAt: Ms;
  /** Insan onayi bekleyen yeni anlik goruntu surumu; onaylaninca `snapshotVer` olur. */
  pendingVer?: number;
}

export interface ReportDoc {
  reporterPid: string;
  targetType: "island" | "plan" | "profile" | "showcase";
  targetId: string;
  category: ReportCategory;
  note?: string;
  createdAt: unknown;
  createdAtMs?: Ms;
  processed?: boolean;
}

/** Tek sozlesme: `shared/moderation-queue.ts` (apps/admin ile paylasilir). */
export type ModerationQueueItem = ModerationQueueDoc;

export interface ModerationDecisionDoc {
  queueId: string;
  by: string;
  decision: "approve" | "reject" | "severe" | "escalate";
  rule: string;
  at: Ms;
}

export interface EntitlementsDoc {
  products: Record<string, { source: "store" | "server"; store: "appstore" | "play"; txId: string; at: Ms; state: "owned" | "refunded" | "revoked" }>;
  giftGranted: Record<string, boolean>;
}

export interface PearlBalanceDoc {
  balance: number;
  updatedAt: Ms;
}

export interface PearlLedgerEntry {
  kind: "purchase" | "spend" | "genesis" | "refund";
  amount: number;
  txId: string | null;
  productId: string | null;
  at: Ms;
}

export interface PurchaseRecordDoc {
  txId: string;
  playerId: string;
  productId: string;
  store: "appstore" | "play";
  deliveredAt: Ms;
  kind: "pearls" | "entitlement";
}

export interface IdempotencyDoc {
  result: unknown;
  at: Ms;
}

export interface RateLimitDoc {
  windowStart: Ms;
  count: number;
}

export type DeletionScope = "profile" | "account";
export interface DeletionRequestDoc {
  uid: string;
  scope: DeletionScope;
  playerId: string | null;
  immediate: boolean;
  state: "requested" | "cancelled" | "done";
  createdAt: unknown;
  createdAtMs?: Ms;
  executeAfter?: Ms;
}
