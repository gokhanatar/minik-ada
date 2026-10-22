import { AS_THRESHOLDS, type IslandSnapshot, type MinikHeader } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { DEFAULT_PLAUSIBILITY, type PlausibilityLimits } from "../config";
import type { Trust } from "../types";

/**
 * Makulluk denetimi (docs/40 s3.6). Saf: ayni girdi -> ayni sonuc. Hile suclamasi yapilmaz;
 * sonuc yalnizca `trust` ve bayrak olarak saklanir. Mutlak tavan asimi ret, Inci asimi kirpma.
 */

export type PlausibilityFlag =
  | "progress_implausible"
  | "cp_level_mismatch"
  | "parcels_implausible"
  | "detail_over_budget"
  | "object_count_mismatch"
  | "coin_balance_mismatch"
  | "coin_rate_implausible"
  | "pearls_clipped"
  | "playtime_implausible"
  | "created_before_launch"
  | "timestamps_inconsistent"
  | "tampered"
  | "debug_touched";

export interface PlausibilityInput {
  header: MinikHeader;
  snapshot: IslandSnapshot;
  /** `island_full` ise gercek kayit; yoksa yalnizca anlik goruntu denetimleri calisir. */
  profile: SaveRoot | null;
  /** MAC eslesmedi mi (core `ImportReport.unverified`). */
  macMismatch: boolean;
  nowMs: number;
}

export type PlausibilityOutcome = "accepted" | "accepted_flagged" | "rejected_corrupt";

export interface PlausibilityResult {
  outcome: PlausibilityOutcome;
  trust: Trust;
  flags: PlausibilityFlag[];
  rejectReason: string | null;
  /** Kirpilan Inci bakiyesi (sunucu cuzdan doguslarinda kullanilir). */
  clippedPearls: number | null;
}

export function checkPlausibility(input: PlausibilityInput, limits: PlausibilityLimits = DEFAULT_PLAUSIBILITY): PlausibilityResult {
  const { header, snapshot: snap, profile, nowMs } = input;
  const flags = new Set<PlausibilityFlag>();
  const reject = (reason: string): PlausibilityResult => ({ outcome: "rejected_corrupt", trust: "unverified", flags: [...flags], rejectReason: reason, clippedPearls: null });

  // Mutlak tavanlar: ihlal = ret (dosya zaten istemcide de yuklenemez).
  if (snap.island.objects.length > limits.maxObjects) return reject("objects_over_absolute");
  if (snap.island.detail.used > snap.island.detail.cap * 2 && snap.island.detail.cap > 0) return reject("detail_over_absolute");

  const as = snap.island.level;
  if (as > limits.maxAs) flags.add("progress_implausible");
  if (snap.island.parcels.length > limits.maxParcels(as)) flags.add("parcels_implausible");
  if (snap.island.detail.used > limits.detailBudget(as) * 1.1) flags.add("detail_over_budget");
  if (header.objectCount !== snap.island.objects.length) flags.add("object_count_mismatch");
  if (header.as !== as) flags.add("progress_implausible");

  let clippedPearls: number | null = null;
  if (profile) {
    const isl = profile.islands[0];
    // Yalnizca "AS, CP'nin izin verdiginden yuksek" yonu supheli; tersi (CP birikmis, AS gec guncel) normaldir.
    if (isl && isl.level > 1 && isl.cp < (AS_THRESHOLDS[Math.min(isl.level, limits.maxAs)] ?? 0)) flags.add("cp_level_mismatch");

    const meta = profile.meta;
    const idOf = (cur: string): number => profile.idTable.indexOf(cur);
    const coinIx = idOf(limits.softCurrencyId);
    const pearlIx = idOf(limits.pearlCurrencyId);
    const cur = profile.wallet.currencies;
    const earned = meta.integrity.earned;
    const spent = meta.integrity.spent;
    if (coinIx >= 0) {
      const k = String(coinIx);
      const bal = cur[k] ?? 0;
      if (k in earned || k in spent) {
        if (bal !== (earned[k] ?? 0) - (spent[k] ?? 0)) flags.add("coin_balance_mismatch");
        if ((earned[k] ?? 0) > limits.maxCoinPerSec * Math.max(1, Math.floor(meta.playTimeMs / 1000)) * 3) flags.add("coin_rate_implausible");
      }
    }
    if (pearlIx >= 0) {
      const bal = cur[String(pearlIx)] ?? 0;
      if (bal > limits.maxPearls) {
        flags.add("pearls_clipped");
        clippedPearls = limits.maxPearls;
      }
    }
    if (meta.playTimeMs / 1000 > (nowMs - meta.createdAt) / 1000 + 60) flags.add("playtime_implausible");
    if (meta.createdAt < limits.launchAtMs) flags.add("created_before_launch");
    const skew = limits.clockSkewMs;
    if (meta.createdAt > nowMs + skew || meta.writtenAt > nowMs + skew || (meta.lastSeenAt ?? 0) > nowMs + skew || meta.writtenAt < meta.createdAt) flags.add("timestamps_inconsistent");
    if (meta.integrity.tampered === true) flags.add("tampered");
    if (meta.integrity.debugTouched === true) flags.add("debug_touched");
  }
  if (header.exportedAt > nowMs + limits.clockSkewMs) flags.add("timestamps_inconsistent");

  const list = [...flags];
  const trust: Trust = input.macMismatch ? "unverified" : list.length > 0 ? "flagged" : "verified";
  return { outcome: list.length > 0 ? "accepted_flagged" : "accepted", trust, flags: list, rejectReason: null, clippedPearls };
}
