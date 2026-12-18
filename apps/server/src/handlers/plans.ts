import { PlanListRequest, PlanUnpublishRequest, planCategoryOf, planRejectKind, type PlanItemWire, type PlanListResponse } from "@minik/schema";
import { ACCOUNT_AGE_MIN } from "../config";
import { fail, ok, type Caller, type Res } from "../ports";
import { validatePlanUpload } from "../pure/validate";
import { buildQueueDoc } from "../shared/moderation-queue";
import type { ModerationQueueItem, PlayerDoc, PublishedPlanDoc } from "../types";
import { bandOf, hasConsent, paths, rateLimit, requireProfile, storagePaths, type Env } from "./common";
import { removeEntriesOfPlan } from "./showcase";
import { cardFor } from "./social";

const PLAN_INCOMING = /^plans-incoming\/([0-9a-f-]{36})\/([A-Za-z0-9_-]{8,40})\.minikplan$/;

export type PlanPublishResult = { planId: string; status: PublishedPlanDoc["status"] };

const queueId = (planId: string): string => `plan_${planId}`;

/**
 * Storage trigger `planPublish` (docs/30 s3.9). Validation is THE SAME as the client's blueprint import
 * pipeline (core `previewImport`): envelope, CRC, schema, budget, asset resolution, name filter.
 * `audience` comes from the object's custom metadata; a child profile cannot request `public`.
 *
 * The server is authoritative (the client is not trusted):
 *  - upload consent (`publishPlans`), account age (7 days), 5 publishes per day;
 *  - under 13 and 13-17 (closed set, ADR 0010): a blueprint cannot have a NAME (emblem only); free-text names for adults only;
 *  - an adult's free-text name goes through the server filter and falls into human review (`pending`); an unnamed blueprint is auto-`approved`;
 *  - `public` only for verified adults and ALWAYS with human review;
 *  - if the planId collides with another profile's blueprint it is not written (`plan_id_taken`): the publishing document cannot be hijacked;
 *  - if the same upload is processed again (trigger retry), the existing result is returned and no quota is spent.
 */
export async function planPublish(env: Env, path: string, audience: "friends" | "public", category?: string): Promise<Res<PlanPublishResult>> {
  const { db, blobs, clock } = env.deps;
  const m = PLAN_INCOMING.exec(path);
  if (!m) return fail("bad_path");
  const pid = m[1]!;
  const planId = m[2]!;
  const reject = async (code: string, detail?: string): Promise<Res<PlanPublishResult>> => {
    // First the entry (the owner sees it via `planList`), then the upload bucket cleanup: once the bucket is empty, the entry is ready.
    const doc: Partial<PublishedPlanDoc> & { reason: string } = { ownerId: pid, planId, status: "rejected", nameStatus: "rejected", audience, publishedAt: clock.nowMs(), reason: code };
    await db.set(paths.plan(planId), doc);
    await blobs.delete(path);
    return fail(code, detail);
  };
  // Another profile's blueprint ID: the document is NOT TOUCHED (no hijacking); only the upload bucket is cleaned.
  const existing = await db.get<PublishedPlanDoc>(paths.plan(planId));
  if (existing && existing.ownerId !== pid) {
    await blobs.delete(path);
    return fail("plan_id_taken");
  }
  // If the same upload is processed again (trigger retry): existing result, no quota spent.
  if (existing && existing.status !== "rejected") {
    await blobs.delete(path);
    return ok({ planId, status: existing.status });
  }
  const player = await db.get<PlayerDoc>(paths.player(pid));
  if (!player || player.deleted === true) return reject("no_player");
  if (!(await hasConsent(env.deps, player.ownerUid, pid, "publishPlans"))) return reject("consent_required");
  if (clock.nowMs() - player.createdAt < (env.planMinAgeMs ?? ACCOUNT_AGE_MIN.planPublishMs)) return reject("account_too_new");
  const band = bandOf(env, player);
  if (audience === "public" && !(band === "adult" && player.flags["adultVerified"] === true)) return reject("public_not_allowed");

  const bytes = await blobs.get(path);
  if (!bytes) return fail("missing");
  const rl = await rateLimit(env.deps, "planPublish", pid);
  if (!rl.ok) return reject(rl.code);
  const v = validatePlanUpload(bytes, { content: env.content, contentVersion: env.contentVersion, ...(env.extraLists ? { extraLists: env.extraLists } : {}) });
  if (!v.ok) return reject(v.code, v.detail);
  // Closed set: there is no free-text blueprint name for under-13 and 13-17 (emblem only).
  if (band !== "adult" && v.value.name !== null) return reject("name_not_allowed");

  // Human review: always for public; for the friend audience, an adult's free-text name (docs/33 s3.4: free-text name). Unnamed: automatic.
  const review = audience === "public" || v.value.name !== null;
  const status: PublishedPlanDoc["status"] = review ? "pending" : "approved";
  const dest = storagePaths.plan(planId);
  await blobs.move(path, dest);
  const doc: PublishedPlanDoc = {
    ownerId: pid,
    planId,
    name: v.value.name === null ? {} : { text: v.value.name },
    nameStatus: status === "approved" ? "approved" : "pending",
    storagePath: dest,
    hash: v.value.hash,
    budget: v.value.budget,
    status,
    audience,
    publishedAt: clock.nowMs(),
    // Discover category: closed set; unknown/missing -> default (free text is never stored anywhere).
    category: planCategoryOf(category),
  };
  await db.set(paths.plan(planId), doc);
  if (status === "pending") {
    const reason = audience === "public" ? "public_submit" : "name_pending";
    const item: ModerationQueueItem = buildQueueDoc({ targetType: "plan", targetId: planId, ownerId: pid, reason, ownerAgeBand: band, audience, nowMs: clock.nowMs(), ...(v.value.name !== null ? { text: v.value.name } : {}) });
    await db.set(paths.queue(queueId(planId)), item);
  }
  return ok({ planId, status });
}

/**
 * `planList({scope})`. `mine`: your own blueprints, in ANY state (pending / live / rejected + rejection CATEGORY), no consent needed
 * (the owner can always see and withdraw their own data). `friends`: ONLY the `approved`, friends-only blueprints of active friends;
 * requires friendship + `friendsVisit` consent. A free-text blueprint name is never sent to an under-13 viewer (ADR 0010).
 */
export async function planList(env: Env, caller: Caller, raw: unknown): Promise<Res<PlanListResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = PlanListRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const { db } = env.deps;
  const pid = me.value.id;
  const items: PlanItemWire[] = [];
  const viewer = bandOf(env, me.value);

  if (parsed.data.scope === "mine") {
    const rows = await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "ownerId", op: "==", value: pid }], 200);
    for (const { id, data: d } of rows) {
      items.push({
        planId: id,
        ownerId: pid,
        status: d.status,
        audience: d.audience,
        ...(d.name?.text ? { name: d.name.text } : {}),
        parts: d.budget?.parts ?? 0,
        publishedAt: d.publishedAt,
        ...(d.status === "rejected" ? { reason: planRejectKind(d.reason) } : {}),
        category: planCategoryOf(d.category),
        ...(d.curated === true ? { curated: true } : {}),
      });
    }
  } else {
    if (!(await hasConsent(env.deps, caller.uid, pid, "friendsVisit"))) return fail("consent_required");
    const friends = await db.query<{ status: string }>(`players/${pid}/friends`, [{ field: "status", op: "==", value: "active" }], 200);
    for (const f of friends) {
      const rows = await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "ownerId", op: "==", value: f.id }, { field: "status", op: "==", value: "approved" }], 100);
      const card = await cardFor(env.deps, f.id, viewer);
      for (const { id, data: d } of rows) {
        if (d.audience !== "friends") continue;
        items.push({
          planId: id,
          ownerId: f.id,
          status: "approved",
          audience: "friends",
          ...(d.name?.text && viewer === "adult" ? { name: d.name.text } : {}),
          parts: d.budget?.parts ?? 0,
          publishedAt: d.publishedAt,
          category: planCategoryOf(d.category),
          owner: card,
        });
      }
    }
  }
  items.sort((a, b) => b.publishedAt - a.publishedAt || (a.planId < b.planId ? -1 : 1));
  return ok({ items });
}

/** `planUnpublish({planId})`: owner only; the server copy, the document and any open review entry are deleted (docs/30 s3.9 withdrawal). */
export async function planUnpublish(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = PlanUnpublishRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const { db, blobs } = env.deps;
  const planId = parsed.data.planId;
  const doc = await db.get<PublishedPlanDoc>(paths.plan(planId));
  if (!doc || doc.ownerId !== me.value.id) return fail("not_found");
  await blobs.delete(storagePaths.plan(planId));
  await blobs.delete(storagePaths.planIncoming(me.value.id, planId));
  await db.delete(paths.plan(planId));
  // Showcase items linked to the blueprint are removed too (a showcase is meaningless without the blueprint).
  await removeEntriesOfPlan(env.deps, me.value.id, planId);
  // Open review entry (publishing or report): its subject is gone.
  for (const qid of [queueId(planId), `report_plan_${planId}`]) {
    const q = await db.get<ModerationQueueItem>(paths.queue(qid));
    if (q && q.state !== "decided") await db.delete(paths.queue(qid));
  }
  return ok(undefined);
}
