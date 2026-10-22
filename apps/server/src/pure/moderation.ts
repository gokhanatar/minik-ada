import { nameFilter, type ContentLookup } from "@minik/core";
import { REPORT_RULES, SEVERE_FILTER_CATEGORIES, type ReportCategory } from "../config";

/**
 * Moderasyon saf cekirdegi (docs/33 s3.4-3.5). Ad suzgeci istemcideki `core` suzgecinin AYNISI
 * + sunucuda tutulan genisletilmis liste + baglam kurali (docs/33 s3.4 madde 2).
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

/** Ad/baslik denetimi. `extra` = Firestore `config/moderation` genisletilmis listesi. */
export function checkNameServer(raw: string, content: ContentLookup, extra?: Partial<nameFilter.FilterLists>, maxGraphemes = nameFilter.NAME_MAX_GRAPHEMES): NameVerdict {
  const lists = extend(nameFilter.filterLists(content), extra);
  const r = nameFilter.checkText(raw, lists, { maxGraphemes });
  if (r.ok) return { ok: true, text: r.text };
  return { ok: false, code: r.code, category: r.category ?? null, severe: isSevere(r.category) };
}

/** Baglam: ada adi + takma ad birlesimi parcalara bolunmus kotu soz uretmemeli. */
export function checkNameContext(parts: readonly string[], content: ContentLookup, extra?: Partial<nameFilter.FilterLists>): NameVerdict {
  const joined = parts.filter((p) => p.length > 0).join(" ");
  if (joined.length === 0) return { ok: true, text: "" };
  const spaced = checkNameServer(joined, content, extra, joined.length + 1);
  if (!spaced.ok) return spaced;
  const glued = parts.join("");
  // Bosluksuz birlesim: harf olmayan karakterler suzgecten once atilir.
  const lettersOnly = glued.replace(/[^\p{L}\p{Nd}]/gu, "");
  if (lettersOnly.length === 0) return { ok: true, text: joined };
  const g = checkNameServer(lettersOnly, content, extra, lettersOnly.length + 1);
  return g.ok ? { ok: true, text: joined } : g;
}

export interface ReportEvidence {
  reporterId: string;
  /** Ayni kumeden gelen sikayetler tek sayilir (aile hesabi). */
  cluster: string;
  category: ReportCategory;
  createdAtMs: number;
  reporterAccountAgeMs: number;
  /** Son N sikayetin onaylanma orani; yeterli veri yoksa null. */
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
 * Esikler (docs/33 s3.5). `context`: arkadas cemberi veya herkese acik. `severe`: hedefin
 * otomatik suzgec bulgusu agir kategoride mi.
 */
export function evaluateReports(evidence: readonly ReportEvidence[], context: "friends" | "public", severe: boolean, nowMs: number): ReportVerdict {
  const recent = context === "public" ? evidence.filter((e) => nowMs - e.createdAtMs <= REPORT_RULES.publicWindowMs) : [...evidence];
  const byCluster = new Map<string, number>();
  for (const e of recent) byCluster.set(e.cluster, Math.max(byCluster.get(e.cluster) ?? 0, reporterWeight(e)));
  const distinct = byCluster.size;
  const total = [...byCluster.values()].reduce((a, b) => a + b, 0);
  const trusted = [...byCluster.values()].filter((w) => w >= REPORT_RULES.newAccountWeight).length;
  if (distinct === 0) return { action: "none", priority: "normal", distinctReporters: 0, totalWeight: 0, reason: null };
  // Agir kategori: tek guvenilir (agirligi >= 0.5) sikayet otomatik gizler.
  if (severe && trusted >= 1) return { action: "hide", priority: "high", distinctReporters: distinct, totalWeight: total, reason: "severe_report" };
  if (context === "public" && trusted >= REPORT_RULES.publicDistinctReporters) return { action: "hide", priority: "high", distinctReporters: distinct, totalWeight: total, reason: "reports" };
  return { action: "queue", priority: context === "friends" || severe ? "high" : "normal", distinctReporters: distinct, totalWeight: total, reason: severe ? "severe_report" : "reports" };
}

/** Haksiz cikan sikayetcinin isabet puanini gunceller (docs/33 s3.5). Son N ile sinirli. */
export function updateHitRate(prev: { approved: number; total: number } | undefined, upheld: boolean): { approved: number; total: number } {
  const p = prev ?? { approved: 0, total: 0 };
  const next = { approved: p.approved + (upheld ? 1 : 0), total: p.total + 1 };
  if (next.total > REPORT_RULES.hitRateSample) {
    // Kayan pencere yaklasimi: oranı koruyarak olcekle.
    const scale = REPORT_RULES.hitRateSample / next.total;
    return { approved: Math.round(next.approved * scale), total: REPORT_RULES.hitRateSample };
  }
  return next;
}

export function hitRate(s: { approved: number; total: number } | undefined): number | null {
  if (!s || s.total < REPORT_RULES.hitRateSample) return null;
  return s.approved / s.total;
}
