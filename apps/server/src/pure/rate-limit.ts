import { RATE_LIMITS, type RateLimitName } from "../config";
import type { RateLimitDoc } from "../types";

/**
 * Fixed-window rate limit (docs/33 s3.6, docs/40 s3.9 item 9: in Functions, not in the rules).
 * Pure step: takes a document and the clock, returns a decision + new document. Persistence is in `handlers/rate-limit.ts`.
 */

export interface RateDecision {
  allowed: boolean;
  next: RateLimitDoc;
  /** If rejected, time remaining until the end of the window (ms). */
  retryAfterMs: number;
}

export function consumeRate(prev: RateLimitDoc | undefined, nowMs: number, limit: number, windowMs: number): RateDecision {
  const fresh = !prev || nowMs - prev.windowStart >= windowMs || nowMs < prev.windowStart;
  const cur: RateLimitDoc = fresh ? { windowStart: nowMs, count: 0 } : prev;
  if (cur.count >= limit) return { allowed: false, next: cur, retryAfterMs: Math.max(0, cur.windowStart + windowMs - nowMs) };
  return { allowed: true, next: { windowStart: cur.windowStart, count: cur.count + 1 }, retryAfterMs: 0 };
}

export function rateConfig(name: RateLimitName): { limit: number; windowMs: number } {
  return RATE_LIMITS[name];
}

/** Document path: key parts contain no path separator. */
export function rateDocPath(name: RateLimitName, key: string): string {
  return `rateLimits/${name}__${key.replace(/[/\\]/g, "_")}`;
}
