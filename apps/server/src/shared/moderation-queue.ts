/**
 * moderationQueue document contract: the server (writer) and apps/admin (reader) use THE SAME type.
 * No dependencies; admin imports it via a relative path. Time fields are integer ms.
 */

export const QUEUE_PRIORITIES = ["P0", "P1", "P2", "P3"] as const;
export type QueuePriority = (typeof QUEUE_PRIORITIES)[number];
/** Legacy server values; the read side only normalizes them. */
export type LegacyPriority = "high" | "normal";

export const QUEUE_KINDS = ["plan", "islandName", "title", "snapshot", "showcase"] as const;
export type QueueKind = (typeof QUEUE_KINDS)[number];

export const QUEUE_STATUSES = ["needs_review", "reported", "hidden", "approved", "rejected", "appealed"] as const;
export type QueueStatus = (typeof QUEUE_STATUSES)[number];

export type QueueTargetType = "island" | "plan" | "profile" | "showcase";
export type QueueReason = "name_pending" | "reports" | "severe_report" | "public_submit" | "showcase_submit";
export type QueueAudience = "friends" | "public";
export type QueueAgeBand = "under_13" | "13_15" | "16_17" | "adult";
export type QueueReportCategory = "offensive" | "bothering" | "impersonation" | "other";

export interface ModerationQueueDoc {
  targetType: QueueTargetType;
  targetId: string;
  ownerId: string;
  reason: QueueReason;
  kind: QueueKind;
  status: QueueStatus;
  priority: QueuePriority;
  ownerAgeBand: QueueAgeBand;
  priorSanctions: number;
  audience: QueueAudience;
  reportCount: number;
  reportCategories: QueueReportCategory[];
  /** Name/title text is kept only during review (docs/33 s3.4 rule 5). */
  text?: string;
  filterFinding?: string;
  reviewImagePaths?: string[];
  createdAt: number;
  /** The SLA clock starts here; the queue is sorted by this field. */
  enqueuedAt: number;
  /** Server workflow: open / decided. `status` is the visible state of the content. */
  state: "open" | "decided";
  /** Decision time (ms) and Firestore TTL (converted to Timestamp in the adapter): the decision record is kept for 1 year (docs/33 s3.11). */
  decidedAt?: number;
  expireAt?: number;
}

/** Queue document + its ID (client read). */
export type QueueItem = ModerationQueueDoc & { id: string };

/** Priority by reason: severe report P0, high report P1, public submission P2, name pending P3 (docs/33 s3.7). */
export function priorityFor(reason: QueueReason, high: boolean): QueuePriority {
  if (reason === "severe_report") return "P0";
  if (reason === "reports") return high ? "P1" : "P2";
  // Showcase submission: public (`high`) P2, friend audience P3.
  if (reason === "showcase_submit") return high ? "P2" : "P3";
  return reason === "public_submit" ? "P2" : "P3";
}

export function normalizePriority(p: QueuePriority | LegacyPriority): QueuePriority {
  return p === "high" ? "P1" : p === "normal" ? "P2" : p;
}

export function kindFor(targetType: QueueTargetType, reason: QueueReason): QueueKind {
  if (targetType === "plan") return "plan";
  if (targetType === "showcase") return "showcase";
  if (targetType === "island") return reason === "name_pending" ? "islandName" : "snapshot";
  return "title";
}

export function statusForReason(reason: QueueReason): QueueStatus {
  return reason === "reports" || reason === "severe_report" ? "reported" : "needs_review";
}

export interface QueueDocInput {
  targetType: QueueTargetType;
  targetId: string;
  ownerId: string;
  reason: QueueReason;
  high?: boolean;
  ownerAgeBand: QueueAgeBand;
  audience: QueueAudience;
  nowMs: number;
  priorSanctions?: number;
  reportCount?: number;
  reportCategories?: QueueReportCategory[];
  text?: string;
}

export function buildQueueDoc(i: QueueDocInput): ModerationQueueDoc {
  return {
    targetType: i.targetType,
    targetId: i.targetId,
    ownerId: i.ownerId,
    reason: i.reason,
    kind: kindFor(i.targetType, i.reason),
    status: statusForReason(i.reason),
    priority: priorityFor(i.reason, i.high === true),
    ownerAgeBand: i.ownerAgeBand,
    priorSanctions: i.priorSanctions ?? 0,
    audience: i.audience,
    reportCount: i.reportCount ?? 0,
    reportCategories: i.reportCategories ?? [],
    ...(i.text !== undefined ? { text: i.text } : {}),
    createdAt: i.nowMs,
    enqueuedAt: i.nowMs,
    state: "open",
  };
}
