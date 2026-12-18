import { LIMITS, REPORT_CATEGORIES, REPORT_TARGET_TYPES, RETENTION, type ReportCategory } from "../config";
import { fail, ok, toMs, type Caller, type Res } from "../ports";
import { checkNameServer, evaluateReports, hitRate, updateHitRate, type ReportEvidence } from "../pure/moderation";
import type { IslandMetaDoc, ModerationDecisionDoc, ModerationQueueItem, PlayerDoc, PublishedPlanDoc, ReportDoc, ReviewStatus, ShowcaseEntryDoc } from "../types";
import { buildQueueDoc, priorityFor } from "../shared/moderation-queue";
import { bandOf, paths, rateLimit, storagePaths, type Env } from "./common";

type Target = ReportDoc["targetType"];
const statsPath = (pid: string) => `players/${pid}/private/reportStats`;
const sanctionsPath = (pid: string) => `players/${pid}/private/sanctions`;

export type ReportOutcome = "ignored" | "recorded" | "queued" | "hidden";

/** The target's owner, context and severe finding. */
async function resolveTarget(env: Env, type: Target, id: string): Promise<{ ownerId: string; context: "friends" | "public"; severe: boolean } | null> {
  const { db } = env.deps;
  if (type === "profile") return (await db.get(paths.player(id))) ? { ownerId: id, context: "friends", severe: false } : null;
  if (type === "island") {
    const pid = id.split(":")[0]!;
    const isl = await db.get<IslandMetaDoc>(paths.island(pid));
    return isl ? { ownerId: pid, context: isl.visibility === "public" ? "public" : "friends", severe: false } : null;
  }
  if (type === "showcase") {
    const entry = await db.get<ShowcaseEntryDoc>(paths.showcase(id));
    return entry ? { ownerId: entry.ownerId, context: entry.audience === "public" ? "public" : "friends", severe: false } : null;
  }
  const plan = await db.get<PublishedPlanDoc>(paths.plan(id));
  if (!plan) return null;
  const name = plan.name.text;
  const severe = name !== undefined && (() => { const v = checkNameServer(name, env.content, env.extraLists); return !v.ok && v.severe; })();
  return { ownerId: plan.ownerId, context: plan.audience === "public" ? "public" : "friends", severe };
}

async function setTargetStatus(env: Env, type: Target, id: string, status: ReviewStatus): Promise<void> {
  const { db } = env.deps;
  if (type === "plan") {
    if (await db.get(paths.plan(id))) await db.update(paths.plan(id), { status });
  } else if (type === "island") {
    const pid = id.split(":")[0]!;
    if (await db.get(paths.island(pid))) await db.update(paths.island(pid), { status });
  } else if (type === "showcase") {
    if (await db.get(paths.showcase(id))) await db.update(paths.showcase(id), { status });
  }
}

/** Firestore `reports/{id}` creation trigger: the whole report pipeline (docs/33 s3.5). */
export async function onReportCreated(env: Env, reportId: string): Promise<ReportOutcome> {
  const { db, clock } = env.deps;
  const path = `reports/${reportId}`;
  const r = await db.get<ReportDoc>(path);
  if (!r || r.processed === true) return "ignored";
  const valid =
    (REPORT_CATEGORIES as readonly string[]).includes(r.category) &&
    (REPORT_TARGET_TYPES as readonly string[]).includes(r.targetType) &&
    typeof r.targetId === "string" &&
    r.targetId.length > 0 &&
    r.targetId.length <= 96 &&
    (r.note === undefined || (typeof r.note === "string" && r.note.length <= LIMITS.reportNoteMax));
  const reporter = await db.get<PlayerDoc>(paths.player(r.reporterPid));
  if (!valid || !reporter) {
    await db.delete(path);
    return "ignored";
  }
  // No free-text note on a child profile (docs/33 s3.5); in `kids` mode everyone counts as under 13 (effective band).
  if (r.note !== undefined && bandOf(env, reporter) !== "adult") await db.update(path, { note: null });
  await db.update(path, { createdAtMs: toMs(r.createdAt) || clock.nowMs() });

  const rl = await rateLimit(env.deps, "report", r.reporterPid);
  if (!rl.ok) {
    await db.update(path, { processed: true, ignored: "rate_limited" });
    return "ignored";
  }
  // Hide immediately from the reporter's view.
  await db.set(paths.hidden(r.reporterPid, `${r.targetType}_${r.targetId.replace(/[/:]/g, "_")}`), { targetType: r.targetType, targetId: r.targetId, at: clock.nowMs() });

  const target = await resolveTarget(env, r.targetType, r.targetId);
  if (!target) {
    await db.update(path, { processed: true });
    return "recorded";
  }
  const all = await db.query<ReportDoc & { createdAtMs?: number }>("reports", [{ field: "targetId", op: "==", value: r.targetId }]);
  const evidence: ReportEvidence[] = [];
  for (const { data } of all) {
    if (data.targetType !== r.targetType) continue;
    const rp = await db.get<PlayerDoc>(paths.player(data.reporterPid));
    if (!rp) continue;
    const stats = await db.get<{ approved: number; total: number }>(statsPath(data.reporterPid));
    evidence.push({
      reporterId: data.reporterPid,
      cluster: rp.ownerUid,
      category: data.category as ReportCategory,
      createdAtMs: data.createdAtMs ?? toMs(data.createdAt),
      reporterAccountAgeMs: clock.nowMs() - rp.createdAt,
      reporterHitRate: hitRate(stats),
    });
  }
  const verdict = evaluateReports(evidence, target.context, target.severe, clock.nowMs());
  await db.update(path, { processed: true });
  if (verdict.action === "none") return "recorded";
  const owner = await db.get<PlayerDoc>(paths.player(target.ownerId));
  const sanctions = await db.get<{ count: number }>(sanctionsPath(target.ownerId));
  const item: ModerationQueueItem = buildQueueDoc({
    targetType: r.targetType,
    targetId: r.targetId,
    ownerId: target.ownerId,
    reason: verdict.reason ?? "reports",
    high: verdict.priority === "high",
    ownerAgeBand: owner?.ageBand ?? "under_13",
    audience: target.context,
    nowMs: clock.nowMs(),
    priorSanctions: sanctions?.count ?? 0,
    reportCount: verdict.distinctReporters,
    reportCategories: [...new Set(evidence.map((e) => e.category))],
  });
  const qid = `report_${r.targetType}_${r.targetId.replace(/[/:]/g, "_")}`;
  const existing = await db.get<ModerationQueueItem>(paths.queue(qid));
  if (!existing || existing.state === "decided") await db.set(paths.queue(qid), item);
  else if (verdict.priority === "high") await db.update(paths.queue(qid), { priority: priorityFor(verdict.reason ?? "reports", true), reportCount: verdict.distinctReporters });
  if (verdict.action === "hide") {
    await setTargetStatus(env, r.targetType, r.targetId, "hidden");
    return "hidden";
  }
  return "queued";
}

export type Decision = ModerationDecisionDoc["decision"];

export interface AppealDoc {
  itemId: string;
  ownerId: string;
  createdAt: number;
  /** The second review goes to a different person; no decision can be made until the cooldown ends. */
  cooldownUntil: number;
  firstReviewerUid: string;
  status: "open" | "upheld" | "overturned";
}

export const APPEAL_COOLDOWN_MS = 24 * 3_600_000;

async function audit(env: Env, e: { actorUid: string; action: string; itemId?: string; targetUserId?: string; rule?: string }): Promise<void> {
  const at = env.deps.clock.nowMs();
  await env.deps.db.set(`auditLog/${at}_${env.deps.ids.random(4)}`, { at, ...e });
}

/**
 * Moderator decision. Records are immutable (docs/33 s3.7): decision documents are append-only.
 * apps/admin names are accepted: `itemId` (= queueId), `hide` (= severe), `escalate_legal` (= escalate), `rejectCategory` (rule name).
 */
export async function moderationDecide(env: Env, caller: Caller, raw: { queueId?: string; itemId?: string; decision: string; rule?: string; rejectCategory?: string }): Promise<Res<{ status: ReviewStatus }>> {
  const input = {
    queueId: String(raw.itemId ?? raw.queueId ?? ""),
    decision: (raw.decision === "hide" ? "severe" : raw.decision === "escalate_legal" ? "escalate" : raw.decision) as Decision,
    rule: String(raw.rule ?? raw.rejectCategory ?? raw.decision),
  };
  const { db, clock } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  if (!caller.moderator) return fail("moderator_required");
  if (!["approve", "reject", "severe", "escalate"].includes(input.decision)) return fail("bad_decision");
  const q = await db.get<ModerationQueueItem>(paths.queue(input.queueId));
  if (!q) return fail("not_found");
  if (q.state === "decided") return fail("already_decided");
  const decisionId = `${input.queueId}_${clock.nowMs()}`;
  await db.set(`moderationDecisions/${decisionId}`, { queueId: input.queueId, by: caller.uid, decision: input.decision, rule: input.rule.slice(0, 64), at: clock.nowMs() } satisfies ModerationDecisionDoc);
  if (input.decision === "escalate") {
    await audit(env, { actorUid: caller.uid, action: "decide:escalate_legal", itemId: input.queueId, rule: input.rule });
    return ok({ status: "pending" });
  }

  const status: ReviewStatus = input.decision === "approve" ? "approved" : input.decision === "severe" ? "hidden" : "rejected";
  if (q.targetType === "island") {
    const [pid, verStr] = q.targetId.split(":");
    const ver = Number(verStr);
    if (pid && Number.isInteger(ver) && status === "approved") {
      await db.update(paths.island(pid), { snapshotVer: ver, storagePath: storagePaths.snapshot(pid, ver), status: "approved", pendingVer: null, publishedAt: clock.nowMs() });
      await db.update(paths.profile(pid), { snapshotVer: ver });
    } else {
      await setTargetStatus(env, "island", q.targetId, status);
    }
  } else if (q.targetType === "plan") {
    await db.update(paths.plan(q.targetId), { status, nameStatus: status === "approved" ? "approved" : "rejected" });
  } else if (q.targetType === "showcase") {
    // No raw rejection code on a moderator rejection/hide: the owner sees category `review` (planRejectKind: no code -> review).
    if (await db.get(paths.showcase(q.targetId))) await db.update(paths.showcase(q.targetId), { status });
  }
  if (input.decision === "severe") {
    const s = (await db.get<{ count: number }>(sanctionsPath(q.ownerId))) ?? { count: 0 };
    await db.set(sanctionsPath(q.ownerId), { count: s.count + 1, lastAt: clock.nowMs() });
  }
  // Reporters: if the decision confirmed the report the accuracy score rises, if unfounded it drops (docs/33 s3.5).
  if (q.reason === "reports" || q.reason === "severe_report") {
    const reports = await db.query<ReportDoc>("reports", [{ field: "targetId", op: "==", value: q.targetId }]);
    const upheld = input.decision !== "approve";
    for (const { data } of reports) {
      const prev = await db.get<{ approved: number; total: number }>(statsPath(data.reporterPid));
      await db.set(statsPath(data.reporterPid), updateHitRate(prev, upheld));
    }
    // Unfounded report: the content is reopened.
    if (!upheld) await setTargetStatus(env, q.targetType, q.targetId, "approved");
  }
  // The decision record is kept for 1 year (docs/33 §3.11); the Firestore TTL field is the backup net, the cleanup job is primary.
  await db.update(paths.queue(input.queueId), { state: "decided", status, decidedAt: clock.nowMs(), expireAt: clock.nowMs() + RETENTION.moderationRecordsMs + RETENTION.ttlGraceMs });
  await audit(env, { actorUid: caller.uid, action: `decide:${raw.decision}`, itemId: input.queueId, rule: input.rule });
  // A negative decision gives a right of appeal: the second review goes to a different person, after a 24-hour cooldown.
  if (status !== "approved") {
    const appeal: AppealDoc = { itemId: input.queueId, ownerId: q.ownerId, createdAt: clock.nowMs(), cooldownUntil: clock.nowMs() + APPEAL_COOLDOWN_MS, firstReviewerUid: caller.uid, status: "open" };
    await db.set(`appeals/${input.queueId}`, appeal);
  }
  return ok({ status });
}

/** Blocking a user (severe violation): the profile becomes invisible, visibility is turned off, the entry is written to the audit log. */
export async function moderationBlockUser(env: Env, caller: Caller, input: { userId: string; reason: string }): Promise<Res<{ ok: true }>> {
  const { db } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  if (!caller.moderator) return fail("moderator_required");
  const p = await db.get<PlayerDoc>(paths.player(input.userId));
  if (!p) return fail("not_found");
  await db.update(paths.player(input.userId), { visibility: "private", flags: { ...p.flags, blocked: true } });
  if (await db.get(paths.island(input.userId))) await db.update(paths.island(input.userId), { status: "hidden", visibility: "private" });
  if (await db.get(paths.profile(input.userId))) await db.update(paths.profile(input.userId), { hidden: true });
  const s = (await db.get<{ count: number }>(sanctionsPath(input.userId))) ?? { count: 0 };
  await db.set(sanctionsPath(input.userId), { count: s.count + 1, lastAt: env.deps.clock.nowMs() });
  await audit(env, { actorUid: caller.uid, action: "block_user", targetUserId: input.userId, rule: String(input.reason).slice(0, 64) });
  return ok({ ok: true });
}

/** Appeal decision: the second review by a different person + after the cooldown. `overturned` reopens the content. */
export async function moderationResolveAppeal(env: Env, caller: Caller, input: { appealId: string; outcome: "upheld" | "overturned" }): Promise<Res<{ ok: true }>> {
  const { db, clock } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  if (!caller.moderator) return fail("moderator_required");
  if (input.outcome !== "upheld" && input.outcome !== "overturned") return fail("bad_decision");
  const a = await db.get<AppealDoc>(`appeals/${input.appealId}`);
  if (!a) return fail("not_found");
  if (a.status !== "open") return fail("already_decided");
  if (a.firstReviewerUid === caller.uid) return fail("same_reviewer");
  if (clock.nowMs() < a.cooldownUntil) return fail("cooldown");
  const q = await db.get<ModerationQueueItem>(paths.queue(a.itemId));
  if (input.outcome === "overturned" && q) {
    if (q.targetType === "island") {
      const [pid, verStr] = q.targetId.split(":");
      const ver = Number(verStr);
      if (pid && Number.isInteger(ver)) {
        await db.update(paths.island(pid), { snapshotVer: ver, storagePath: storagePaths.snapshot(pid, ver), status: "approved", pendingVer: null });
        await db.update(paths.profile(pid), { snapshotVer: ver });
      }
    } else if (q.targetType === "plan") {
      await db.update(paths.plan(q.targetId), { status: "approved", nameStatus: "approved" });
    } else if (q.targetType === "showcase") {
      await db.update(paths.showcase(q.targetId), { status: "approved" });
    }
  }
  await db.update(`appeals/${input.appealId}`, { status: input.outcome });
  await audit(env, { actorUid: caller.uid, action: `appeal:${input.outcome}`, itemId: a.itemId });
  return ok({ ok: true });
}
