/** Sunucu belge şekilleri (docs/33 §4). Yazımları yalnızca Cloud Functions yapar. */
export type Priority = "P0" | "P1" | "P2" | "P3";
export type ContentKind = "plan" | "islandName" | "title" | "snapshot";
export type ContentStatus = "needs_review" | "reported" | "hidden" | "approved" | "rejected" | "appealed";
export type ReportCategory = "offensive" | "bothers_me" | "impersonation" | "other";
export type RejectCategory = "offensive" | "sexual" | "hate_symbol" | "child_safety" | "personal_data" | "impersonation" | "other";
export type Audience = "friends" | "public";

export interface QueueItem {
  id: string;
  kind: ContentKind;
  status: ContentStatus;
  priority: Priority;
  /** Epoch ms; SLA saati buradan başlar. */
  enqueuedAt: number;
  ownerId: string;
  ownerAgeBand: "child" | "adult";
  priorSanctions: number;
  audience: Audience;
  /** Ad/başlık metni yalnızca inceleme süresince tutulur (docs/33 §3.4 kural 5). */
  text?: string;
  filterFinding?: string;
  reviewImagePaths?: string[];
  reportCount: number;
  reportCategories: ReportCategory[];
}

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
  /** İkinci inceleme farklı kişiye gider; soğuma süresi bitene kadar karar verilemez. */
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
