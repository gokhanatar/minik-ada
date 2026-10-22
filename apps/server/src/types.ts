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
}

export interface ProfileCard {
  nick: { adjId: string; nounId: string };
  emblem: [number, number, number];
  snapshotVer: number;
  thumbPath: string | null;
}

export interface SaveMetaDoc {
  seq: number;
  vv: Record<string, number>;
  checksum: string;
  storagePath: string;
  updatedAt: Ms;
  history: Array<{ seq: number; storagePath: string }>;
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
  targetType: "island" | "plan" | "profile";
  targetId: string;
  category: ReportCategory;
  note?: string;
  createdAt: unknown;
  createdAtMs?: Ms;
  processed?: boolean;
}

export interface ModerationQueueItem {
  targetType: "island" | "plan" | "profile";
  targetId: string;
  ownerId: string;
  reason: "name_pending" | "reports" | "severe_report" | "public_submit";
  priority: "high" | "normal";
  ownerAgeBand: AgeBand;
  createdAt: Ms;
  /** Moderasyon araci (apps/admin) siralama/SLA alani. */
  enqueuedAt?: Ms;
  state: "open" | "decided";
}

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
