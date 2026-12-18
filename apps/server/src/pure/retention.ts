import { MS, RETENTION } from "../config";

/**
 * Firestore TTL field for retention periods (compliance U-03, docs/33 s3.11). The primary cleanup is `runCleanup` (scheduled job, looks at
 * the time fields); `expireAt` (Timestamp) is the BACKUP net via the Firestore TTL policy in case the job fails: the platform deletes after period + `ttlGraceMs`.
 * The `FirestoreDb` adapter applies `withTtl` when writing and converts the numeric `expireAt` value to a Timestamp (back to ms when reading).
 * The configuration file `firestore.indexes.json` `fieldOverrides[].ttl` MATCHES this (checked by `retention.test.ts`). NOT DEPLOYED.
 */

export interface TtlRule {
  /** Collection ID (second-to-last segment of the document path): `visits`, `inbox`/`stickers` for a subcollection. */
  collection: string;
  /** Retention period (ms); `ttlGraceMs` is added. */
  ms: number;
  /** Numeric field carrying the base time (ms); otherwise the write time. */
  from?: string;
}

export const TTL_RULES: readonly TtlRule[] = [
  { collection: "visits", ms: RETENTION.visitsMs, from: "createdAtMs" },
  { collection: "reactions", ms: RETENTION.reactionsMs, from: "createdAtMs" },
  { collection: "inbox", ms: RETENTION.reactionsMs, from: "at" },
  { collection: "stickers", ms: RETENTION.showcaseReactionMs, from: "at" },
  { collection: "reports", ms: RETENTION.reportsMs, from: "createdAtMs" },
  { collection: "idempotency", ms: RETENTION.idempotencyMs, from: "at" },
  { collection: "rateLimits", ms: MS.day, from: "windowStart" },
  { collection: "moderationDecisions", ms: RETENTION.moderationRecordsMs, from: "at" },
  { collection: "appeals", ms: RETENTION.moderationRecordsMs, from: "createdAt" },
  { collection: "auditLog", ms: RETENTION.moderationRecordsMs, from: "at" },
  { collection: "pairings", ms: RETENTION.pairingMs, from: "expiresAt" },
  { collection: "parentCodes", ms: RETENTION.pairingMs, from: "expiresAt" },
];

/**
 * Collections that DO NOT REQUIRE `expireAt` but have a TTL policy: code writes the field explicitly in these documents (the period is unknown at
 * creation or the document is an open item): `showcaseEntries` (end of week + archive), `moderationQueue` (only once decided), `deletionRequests` (once completed).
 */
export const TTL_EXPLICIT: readonly string[] = ["showcaseEntries", "moderationQueue", "deletionRequests"];

/** All collection IDs with a TTL policy (the configuration file matches this). */
export const TTL_COLLECTIONS: readonly string[] = [...TTL_RULES.map((r) => r.collection), ...TTL_EXPLICIT];

/** Collection ID of a document path (`a/b` -> `a`; `a/b/c/d` -> `c`). */
export const collectionIdOf = (path: string): string => {
  const parts = path.split("/");
  return parts[parts.length - 2] ?? "";
};

/** If the document has no `expireAt`, fills it according to the rule (numeric ms); does not touch a collection without a rule. Does not modify the input. */
export function withTtl<T extends object>(path: string, data: T, nowMs: number): T & { expireAt?: number } {
  const d = data as Record<string, unknown>;
  if (typeof d["expireAt"] === "number") return data;
  const rule = TTL_RULES.find((r) => r.collection === collectionIdOf(path));
  if (!rule) return data;
  const base = rule.from && typeof d[rule.from] === "number" ? (d[rule.from] as number) : nowMs;
  return { ...data, expireAt: base + rule.ms + RETENTION.ttlGraceMs };
}
