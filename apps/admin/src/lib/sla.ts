import type { Audience, Priority, QueueItem } from "./types";

const HOUR = 3_600_000;

/** docs/33 §3.7 SLA table (hours). */
export const SLA_HOURS: Record<Priority, number> = { P0: 24, P1: 24, P2: 72, P3: 48 };

export type SlaState = "ok" | "warn" | "breach";

export interface SlaInfo {
  state: SlaState;
  remainingMs: number;
}

/** The last 25% of the window is a warning; once it expires, a breach. */
export function slaInfo(priority: Priority, enqueuedAt: number, now: number): SlaInfo {
  const total = SLA_HOURS[priority] * HOUR;
  const remainingMs = enqueuedAt + total - now;
  const state: SlaState = remainingMs <= 0 ? "breach" : remainingMs <= total * 0.25 ? "warn" : "ok";
  return { state, remainingMs };
}

export function formatRemaining(ms: number): string {
  const abs = Math.abs(ms);
  const h = Math.floor(abs / HOUR);
  const m = Math.floor((abs % HOUR) / 60_000);
  const text = h > 0 ? `${h} sa ${m} dk` : `${m} dk`;
  return ms < 0 ? `${text} gecikti` : `${text} kaldı`;
}

/** Capacity fuse (docs/33 §3.7): pending > 200 or oldest P3 > 72 hours. */
export function capacityTripped(items: readonly QueueItem[], now: number): boolean {
  if (items.length > 200) return true;
  return items.some((i) => i.priority === "P3" && now - i.enqueuedAt > 72 * HOUR);
}

const SEVERE: ReadonlySet<string> = new Set(["sexual", "hate_symbol", "child_safety", "personal_data"]);

export interface ThresholdView {
  weighted: number;
  needed: number;
  hasSevere: boolean;
  wouldAutoHide: boolean;
}

/**
 * Report threshold view (docs/33 §3.5): 3 weighted reports for public content,
 * 1 within the friend circle; 1 for a severe category. Weights are computed on the server and summed here.
 */
export function thresholdView(audience: Audience, weights: readonly number[], severeCategoryReported: boolean): ThresholdView {
  const weighted = weights.reduce((a, b) => a + b, 0);
  const needed = audience === "public" ? 3 : 1;
  return { weighted, needed, hasSevere: severeCategoryReported, wouldAutoHide: severeCategoryReported || weighted >= needed };
}

export function isSevereCategory(c: string): boolean {
  return SEVERE.has(c);
}
