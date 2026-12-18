import type { SaveMetaWire } from "@minik/schema";
import type { ModerationQueueDoc } from "./shared/moderation-queue";
import type { AgeBand, ConsentFeature, ReportCategory, Visibility } from "./config";

/** Time fields are integer ms in server documents; client writes bring a Timestamp (`toMs`). */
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
  /** Verified maximum scope (VPC result or the person's own consent); `consentScopes` toggles within it. */
  approved?: Partial<Record<ConsentFeature, boolean>>;
  /** Pending VPC session (`pending_verification`); the webhook matches against this. */
  vpcSessionId?: string;
  vpcExpiresAt?: Ms;
  vpcUrl?: string | null;
  /** Scopes requested from the parent (while pending). */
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
  /** Coarse country (ISO alpha-2): only for the parental consent threshold (age-policy); otherwise the most conservative threshold. */
  country?: string;
}

export interface ProfileCard {
  nick: { adjId: string; nounId: string };
  emblem: [number, number, number];
  snapshotVer: number;
  thumbPath: string | null;
  /** Only in the adult band: a free-text nickname that passed the name filter (ADR 0010). */
  nickText?: string;
}

/** `players/{p}/private/save` (docs/40 §3.7): `SaveMeta` (wire contract) + storage fields. */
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
  /** Client contract (packages/services-firebase wire.ts): last ticket request and upload result. */
  lastRequestId?: string;
  lastResult?: "promoted" | "equal" | "conflict" | "rejected";
  lastError?: string;
  /** Last ticket: expected `seq` and checksum (docs/40 s3.4 step 2); the upload is verified against these. */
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
   * The account (`uid`) that gave each side's approval: on a side that requires parental consent, activation re-checks that the approval came
   * from the OWNER of that profile, an account with verified parental consent (defense layer; written by the server only).
   */
  approvedBy?: { from?: string; to?: string };
  createdAt: Ms;
  expiresAt: Ms;
}

export interface PairingDoc {
  hostPlayerId: string;
  /** Digest of the pairing token; the raw token is not stored. */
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
  /** The `stickerLeave` callable created and processed it itself; the trigger does not process it again (quota is not spent twice). The rules do not allow this field: the client cannot write it. */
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
  /** Only `rejected`: server rejection code (mapped to a category by `planRejectKind`; the raw code does not go to the client). Absent on a moderator rejection. */
  reason?: string;
  /** Discover category (closed set, `PLAN_CATEGORIES`); requested at upload, unknown -> `decor`. */
  category?: string;
  /** Moderator curated selection (Discover) and the "suitable for children" flag (under-13s see only these). Written only by `moderationCurate`. */
  curated?: boolean;
  kidSafe?: boolean;
}

/**
 * Weekly theme showcase item (B5, ADR 0010): `showcaseEntries/{entryId}`. There are NO score, ranking or vote count fields (rules test).
 * The `plan` kind refers to one's own approved blueprint; the `photo` kind is in Storage at `showcase/{entryId}/photo.jpg` (only while approved).
 */
export interface ShowcaseEntryDoc {
  ownerId: string;
  /** Continuous week index (`weekOfMs`, UTC Monday). */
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
  /** Owner's age band (the band at publish time, for the audience decision). */
  ownerBand: AgeBand;
  curated?: boolean;
  kidSafe?: boolean;
  /** Firestore TTL (converted to Timestamp in the adapter): end of week + archive period + margin. */
  expireAt?: Ms;
}

/** Showcase reaction (`showcaseEntries/{id}/stickers/{viewerPid}`): one preset sticker per item per viewer; the count is never shown anywhere. */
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
  /** New snapshot version awaiting human approval; becomes `snapshotVer` once approved. */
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

/** Single contract: `shared/moderation-queue.ts` (shared with apps/admin). */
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
