/** Server document shapes (docs/33 §4). Only Cloud Functions perform writes. */
import type {
  QueueAudience,
  QueueItem as SharedQueueItem,
  QueueKind,
  QueuePriority,
  QueueReportCategory,
  QueueStatus,
} from "../../../server/src/shared/moderation-queue";

export type Priority = QueuePriority;
export type ContentKind = QueueKind;
export type ContentStatus = QueueStatus;
export type ReportCategory = QueueReportCategory;
export type Audience = QueueAudience;
export type RejectCategory = "offensive" | "sexual" | "hate_symbol" | "child_safety" | "personal_data" | "impersonation" | "other";

/** moderationQueue document: the single contract shared with the server. */
export type QueueItem = SharedQueueItem;

export interface ReportRow {
  id: string;
  itemId: string;
  category: ReportCategory;
  weight: number;
  createdAt: number;
}

export interface AppealRow {
  id: string;
  itemId: string;
  ownerId: string;
  createdAt: number;
  /** The second review goes to a different person; no decision can be made until the cooldown ends. */
  cooldownUntil: number;
  firstReviewerUid: string;
  status: "open" | "upheld" | "overturned";
}

export interface AuditRow {
  id: string;
  at: number;
  actorUid: string;
  action: string;
  itemId?: string;
  targetUserId?: string;
  rule?: string;
}

export type Decision = "approve" | "reject" | "hide" | "severe" | "escalate_legal";

export interface DecideInput {
  itemId: string;
  decision: Decision;
  rejectCategory?: RejectCategory;
}
