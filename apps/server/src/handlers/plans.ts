import { ACCOUNT_AGE_MIN } from "../config";
import { fail, ok, type Res } from "../ports";
import { validatePlanUpload } from "../pure/validate";
import { buildQueueDoc } from "../shared/moderation-queue";
import type { ModerationQueueItem, PlayerDoc, PublishedPlanDoc } from "../types";
import { hasConsent, paths, rateLimit, storagePaths, type Env } from "./common";

const PLAN_INCOMING = /^plans-incoming\/([0-9a-f-]{36})\/([A-Za-z0-9_-]{8,40})\.minikplan$/;

export type PlanPublishResult = { planId: string; status: PublishedPlanDoc["status"] };

/**
 * Storage tetikleyicisi `planPublish` (docs/30 s3.9). Dogrulama istemcideki plan ice aktarma
 * hattinin AYNISIDIR (core `previewImport`): zarf, CRC, sema, butce, varlik cozumu, ad suzgeci.
 * `audience` nesne ozel metaverisinden gelir; cocuk profili `public` isteyemez.
 */
export async function planPublish(env: Env, path: string, audience: "friends" | "public"): Promise<Res<PlanPublishResult>> {
  const { db, blobs, clock } = env.deps;
  const m = PLAN_INCOMING.exec(path);
  if (!m) return fail("bad_path");
  const pid = m[1]!;
  const planId = m[2]!;
  const reject = async (code: string, detail?: string): Promise<Res<PlanPublishResult>> => {
    await blobs.delete(path);
    const doc: Partial<PublishedPlanDoc> & { reason: string } = { ownerId: pid, planId, status: "rejected", nameStatus: "rejected", audience, publishedAt: clock.nowMs(), reason: detail ? `${code}:${detail}` : code };
    await db.set(paths.plan(planId), doc);
    return fail(code, detail);
  };
  const player = await db.get<PlayerDoc>(paths.player(pid));
  if (!player || player.deleted === true) return reject("no_player");
  if (!(await hasConsent(env.deps, player.ownerUid, pid, "publishPlans"))) return reject("consent_required");
  if (clock.nowMs() - player.createdAt < ACCOUNT_AGE_MIN.planPublishMs) return reject("account_too_new");
  if (audience === "public" && !(player.ageBand === "adult" && player.flags["adultVerified"] === true)) return reject("public_not_allowed");
  const rl = await rateLimit(env.deps, "planPublish", pid);
  if (!rl.ok) return reject(rl.code);

  const bytes = await blobs.get(path);
  if (!bytes) return fail("missing");
  const v = validatePlanUpload(bytes, { content: env.content, contentVersion: env.contentVersion, ...(env.extraLists ? { extraLists: env.extraLists } : {}) });
  if (!v.ok) return reject(v.code, v.detail);

  // Arkadas kitlesi: otomatik denetim yeter. Herkese acik: insan incelemesi (docs/33 s3.4).
  const status: PublishedPlanDoc["status"] = audience === "public" ? "pending" : "approved";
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
  };
  await db.set(paths.plan(planId), doc);
  if (status === "pending") {
    const item: ModerationQueueItem = buildQueueDoc({ targetType: "plan", targetId: planId, ownerId: pid, reason: "public_submit", ownerAgeBand: player.ageBand, audience, nowMs: clock.nowMs(), ...(v.value.name !== null ? { text: v.value.name } : {}) });
    await db.set(paths.queue(`plan_${planId}`), item);
  }
  return ok({ planId, status });
}
