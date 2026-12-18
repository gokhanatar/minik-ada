import { nameFilter, type ContentLookup } from "@minik/core";
import { REPORT_RULES, SEVERE_FILTER_CATEGORIES, type ReportCategory } from "../config";

/**
 * Moderation pure core (docs/33 s3.4-3.5). The name filter is THE SAME as the client's `core` filter
 * + the extended list kept on the server + the context rule (docs/33 s3.4 item 2).
 */

export type NameVerdict = { ok: true; text: string } | { ok: false; code: string; category: string | null; severe: boolean };

const isSevere = (c: string | undefined): boolean => c !== undefined && (SEVERE_FILTER_CATEGORIES as readonly string[]).includes(c);

function extend(base: nameFilter.FilterLists, extra: Partial<nameFilter.FilterLists> | undefined): nameFilter.FilterLists {
  if (!extra) return base;
  return {
    exact: [...base.exact, ...(extra.exact ?? [])],
    stem: [...base.stem, ...(extra.stem ?? [])],
    anywhere: [...base.anywhere, ...(extra.anywhere ?? [])],
    allow: [...base.allow, ...(extra.allow ?? [])],
  };
}

/** Name/title check. `extra` = the Firestore `config/moderation` extended list. */
export function checkNameServer(raw: string, content: ContentLookup, extra?: Partial<nameFilter.FilterLists>, maxGraphemes = nameFilter.NAME_MAX_GRAPHEMES): NameVerdict {
  const lists = extend(nameFilter.filterLists(content), extra);
  const r = nameFilter.checkText(raw, lists, { maxGraphemes });
  if (r.ok) return { ok: true, text: r.text };
  return { ok: false, code: r.code, category: r.category ?? null, severe: isSevere(r.category) };
}

/** Context: the island name + nickname combination must not produce a profanity split into pieces. */
export function checkNameContext(parts: readonly string[], content: ContentLookup, extra?: Partial<nameFilter.FilterLists>): NameVerdict {
  const joined = parts.filter((p) => p.length > 0).join(" ");
  if (joined.length === 0) return { ok: true, text: "" };
  const spaced = checkNameServer(joined, content, extra, joined.length + 1);
  if (!spaced.ok) return spaced;
  const glued = parts.join("");
  // Space-free join: non-letter characters are dropped before filtering.
  const lettersOnly = glued.replace(/[^\p{L}\p{Nd}]/gu, "");
  if (lettersOnly.length === 0) return { ok: true, text: joined };
  const g = checkNameServer(lettersOnly, content, extra, lettersOnly.length + 1);
  return g.ok ? { ok: true, text: joined } : g;
}

export interface ReportEvidence {
  reporterId: string;
  /** Reports from the same cluster count as one (family account). */
  cluster: string;
  category: ReportCategory;
  createdAtMs: number;
  reporterAccountAgeMs: number;
  /** Confirmation rate of the last N reports; null if there is not enough data. */
  reporterHitRate: number | null;
}

export type ReportAction = "none" | "queue" | "hide";
export interface ReportVerdict {
  action: ReportAction;
  priority: "high" | "normal";
  distinctReporters: number;
  totalWeight: number;
  reason: "reports" | "severe_report" | null;
}

export function reporterWeight(e: Pick<ReportEvidence, "reporterAccountAgeMs" | "reporterHitRate">): number {
  let w = 1;
  if (e.reporterAccountAgeMs < REPORT_RULES.newAccountAgeMs) w *= REPORT_RULES.newAccountWeight;
  if (e.reporterHitRate !== null && e.reporterHitRate < REPORT_RULES.lowHitRateBelow) w *= REPORT_RULES.lowHitRateWeight;
  return w;
}

/**
 * Thresholds (docs/33 s3.5). `context`: friend circle or public. `severe`: whether the target's
 * automatic filter finding is in a severe category.
 */
export function evaluateReports(evidence: readonly ReportEvidence[], context: "friends" | "public", severe: boolean, nowMs: number): ReportVerdict {
  const recent = context === "public" ? evidence.filter((e) => nowMs - e.createdAtMs <= REPORT_RULES.publicWindowMs) : [...evidence];
  const byCluster = new Map<string, number>();
  for (const e of recent) byCluster.set(e.cluster, Math.max(byCluster.get(e.cluster) ?? 0, reporterWeight(e)));
  const distinct = byCluster.size;
  const total = [...byCluster.values()].reduce((a, b) => a + b, 0);
  const trusted = [...byCluster.values()].filter((w) => w >= REPORT_RULES.newAccountWeight).length;
  if (distinct === 0) return { action: "none", priority: "normal", distinctReporters: 0, totalWeight: 0, reason: null };
  // Severe category: a single trusted (weight >= 0.5) report hides automatically.
  if (severe && trusted >= 1) return { action: "hide", priority: "high", distinctReporters: distinct, totalWeight: total, reason: "severe_report" };
  if (context === "public" && trusted >= REPORT_RULES.publicDistinctReporters) return { action: "hide", priority: "high", distinctReporters: distinct, totalWeight: total, reason: "reports" };
  return { action: "queue", priority: context === "friends" || severe ? "high" : "normal", distinctReporters: distinct, totalWeight: total, reason: severe ? "severe_report" : "reports" };
}

/** Updates the accuracy score of a reporter whose report proved unfounded (docs/33 s3.5). Limited to the last N. */
export function updateHitRate(prev: { approved: number; total: number } | undefined, upheld: boolean): { approved: number; total: number } {
  const p = prev ?? { approved: 0, total: 0 };
  const next = { approved: p.approved + (upheld ? 1 : 0), total: p.total + 1 };
  if (next.total > REPORT_RULES.hitRateSample) {
    // Sliding window approach: scale while keeping the ratio.
    const scale = REPORT_RULES.hitRateSample / next.total;
    return { approved: Math.round(next.approved * scale), total: REPORT_RULES.hitRateSample };
  }
  return next;
}

export function hitRate(s: { approved: number; total: number } | undefined): number | null {
  if (!s || s.total < REPORT_RULES.hitRateSample) return null;
  return s.approved / s.total;
}
