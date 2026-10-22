import { allRows, importIsland, planFileToCode, previewImport, SNAPSHOT_LIMITS, type ImportReport, type IslandSnapshot, type MinikHeader } from "@minik/core";
import type { nameFilter } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { LIMITS } from "../config";
import { fail, ok, type Res } from "../ports";
import type { ServerContent } from "./content";
import { checkNameServer } from "./moderation";
import { checkPlausibility, type PlausibilityResult } from "./plausibility";
import type { PlausibilityLimits } from "../config";

/**
 * Yukleme dogrulayicilari. Istemcideki ice aktarma hattinin AYNI core fonksiyonlarini cagirir
 * (plan s7.10: "core saf TS -> Cloud Functions'ta aynen"); burada yalnizca sunucu ekleri vardir:
 * boyut tavani, genisletilmis ad listesi, butce ozeti, makulluk.
 */

export interface ValidatorContext {
  content: ServerContent;
  contentVersion: string;
  extraLists?: Partial<nameFilter.FilterLists>;
}

export interface PlanCheck {
  hash: string;
  name: string | null;
  budget: { parts: number; flat: number };
  legacy: number;
}

/** Plan dosyasi (`MNKP` zarfi) -> dogrulanmis ozet. Hata kodlari core `reject` kodlaridir. */
export function validatePlanUpload(bytes: Uint8Array, ctx: ValidatorContext): Res<PlanCheck> {
  if (bytes.length > LIMITS.planMaxBytes) return fail("too_large");
  const code = planFileToCode(bytes);
  if (code === null) return fail("not_a_plan");
  // previewImport yalnizca meta.contentVersion, blueprints ve inventory.recipes okur.
  const stub = { meta: { contentVersion: ctx.contentVersion }, blueprints: [], inventory: { recipes: [] }, idTable: [] } as unknown as SaveRoot;
  const res = previewImport(stub, ctx.content, code);
  if ("ok" in res) return fail(res.code, res.reasons.join(","));
  if (res.nameDropped) return fail("name_blocked", "core_filter");
  const name = res.body[2];
  if (name !== null) {
    const v = checkNameServer(name, ctx.content, ctx.extraLists);
    if (!v.ok) return fail("name_blocked", v.code);
  }
  return ok({ hash: res.hash, name, budget: { parts: res.parts, flat: allRows(res.body).length }, legacy: res.legacy });
}

export interface SnapshotCheck {
  snapshot: IslandSnapshot;
  header: MinikHeader;
  report: ImportReport;
  profile: SaveRoot | null;
}

/** Ada anlik goruntusu (`island_snapshot`) yuklemesi: kap + sema + butce (core importIsland) + ad suzgeci. */
export function validateSnapshotUpload(bytes: Uint8Array, ctx: ValidatorContext): Res<SnapshotCheck> {
  if (bytes.length > LIMITS.snapshotMaxBytes) return fail("too_large");
  const r = importIsland(bytes, {
    content: ctx.content,
    contentVersion: ctx.contentVersion,
    expectKind: "island_snapshot",
    nameFilter: (t) => checkNameServer(t, ctx.content, ctx.extraLists).ok,
  });
  if (!r.ok) return fail(r.report.reason ?? "corrupt", r.reasons.join(","));
  const s = r.snapshot;
  // Mutlak tavanlar importIsland'da da var; burada acik ikinci kapi (sozlesme testi icin).
  if (s.island.objects.length > SNAPSHOT_LIMITS.objects || s.island.parcels.length > SNAPSHOT_LIMITS.parcels) return fail("over_budget");
  if (r.report.header === null) return fail("corrupt", "header");
  return ok({ snapshot: s, header: r.report.header, report: r.report, profile: null });
}

export interface FullSaveCheck extends SnapshotCheck {
  plausibility: PlausibilityResult;
}

/** Tam kayit (`island_full`) yukleme: kap -> sema -> makulluk (docs/40 s3.4 adim 4). */
export function validateFullSaveUpload(bytes: Uint8Array, ctx: ValidatorContext, nowMs: number, limits?: PlausibilityLimits): Res<FullSaveCheck> {
  if (bytes.length > LIMITS.saveMaxBytes) return fail("too_large");
  const r = importIsland(bytes, { content: ctx.content, contentVersion: ctx.contentVersion, expectKind: "island_full" });
  if (!r.ok) return fail(r.report.reason ?? "corrupt", r.reasons.join(","));
  if (r.report.header === null) return fail("corrupt", "header");
  const plausibility = checkPlausibility({ header: r.report.header, snapshot: r.snapshot, profile: r.profile, macMismatch: r.report.unverified, nowMs }, limits);
  if (plausibility.outcome === "rejected_corrupt") return fail("rejected_corrupt", plausibility.rejectReason ?? "");
  return ok({ snapshot: r.snapshot, header: r.report.header, report: r.report, profile: r.profile, plausibility });
}
