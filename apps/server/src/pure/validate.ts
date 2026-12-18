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
 * Upload validators. Call THE SAME core functions as the client's import pipeline
 * (plan s7.10: "core pure TS -> as is in Cloud Functions"); only server extras are here:
 * size cap, extended name list, budget summary, plausibility.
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

/** Blueprint file (`MNKP` envelope) -> verified summary. Error codes are core `reject` codes. */
export function validatePlanUpload(bytes: Uint8Array, ctx: ValidatorContext): Res<PlanCheck> {
  if (bytes.length > LIMITS.planMaxBytes) return fail("too_large");
  const code = planFileToCode(bytes);
  if (code === null) return fail("not_a_plan");
  // previewImport reads only meta.contentVersion, blueprints and inventory.recipes.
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

/** Island snapshot (`island_snapshot`) upload: container + schema + budget (core importIsland) + name filter. */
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
  // Absolute caps also exist in importIsland; here an explicit second gate (for the contract test).
  if (s.island.objects.length > SNAPSHOT_LIMITS.objects || s.island.parcels.length > SNAPSHOT_LIMITS.parcels) return fail("over_budget");
  if (r.report.header === null) return fail("corrupt", "header");
  return ok({ snapshot: s, header: r.report.header, report: r.report, profile: null });
}

export interface FullSaveCheck extends SnapshotCheck {
  plausibility: PlausibilityResult;
}

/** Full save (`island_full`) upload: container -> schema -> plausibility (docs/40 s3.4 step 4). */
export function validateFullSaveUpload(bytes: Uint8Array, ctx: ValidatorContext, nowMs: number, limits?: PlausibilityLimits): Res<FullSaveCheck> {
  if (bytes.length > LIMITS.saveMaxBytes) return fail("too_large");
  const r = importIsland(bytes, { content: ctx.content, contentVersion: ctx.contentVersion, expectKind: "island_full" });
  if (!r.ok) return fail(r.report.reason ?? "corrupt", r.reasons.join(","));
  if (r.report.header === null) return fail("corrupt", "header");
  const plausibility = checkPlausibility({ header: r.report.header, snapshot: r.snapshot, profile: r.profile, macMismatch: r.report.unverified, nowMs }, limits);
  if (plausibility.outcome === "rejected_corrupt") return fail("rejected_corrupt", plausibility.rejectReason ?? "");
  return ok({ snapshot: r.snapshot, header: r.report.header, report: r.report, profile: r.profile, plausibility });
}
