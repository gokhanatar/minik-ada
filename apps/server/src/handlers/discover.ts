import { DiscoverListRequest, DISCOVER_MAX_ITEMS, ModerationCurateRequest, planCategoryOf, type DiscoverListResponse, type ModerationCurateResponse, type PlanItemWire } from "@minik/schema";
import { fail, ok, type Caller, type Res } from "../ports";
import type { FriendDoc, PlayerDoc, PublishedPlanDoc, ShowcaseEntryDoc } from "../types";
import { bandOf, hasAnyConsent, paths, requireProfile, type Env } from "./common";
import { blocked, cardFor } from "./social";

/**
 * Discover (B5; ADR 0010, docs/29 §3.11, docs/32 §3.7). Only moderation-APPROVED, live blueprints; no search, no free text, browsing
 * by closed categories only. THE SERVER DECIDES THE AUDIENCE:
 *  - under 13 (and 13-17): only curated blueprints marked "suitable for children" and APPROVED friend blueprints;
 *  - adult: curated + approved `public` blueprints + friend blueprints.
 * A `public` blueprint is only a human-approved blueprint of a verified adult owner (`planPublish`); a child's blueprint never reaches anyone but their friends.
 * A free-text blueprint name goes only to adult viewers. There are no ranking/score/vote fields.
 */
export async function discoverList(env: Env, caller: Caller, raw: unknown): Promise<Res<DiscoverListResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = DiscoverListRequest.safeParse(raw ?? {});
  if (!parsed.success) return fail("bad_request");
  const { db } = env.deps;
  const pid = me.value.id;
  // Minimum condition for reading: active consent (under 13: verified parental consent). Curated content collects no personal data, but the session belongs to a child.
  if (!(await hasAnyConsent(env.deps, caller.uid, pid))) return fail("consent_required");
  const viewer = bandOf(env, me.value);
  const want = parsed.data.category;
  const seen = new Map<string, { d: PublishedPlanDoc; friend: boolean }>();

  const friends = await db.query<FriendDoc>(`players/${pid}/friends`, [{ field: "status", op: "==", value: "active" }], 200);
  const friendIds = new Set(friends.map((f) => f.id));
  for (const f of friends) {
    for (const r of await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "ownerId", op: "==", value: f.id }, { field: "status", op: "==", value: "approved" }], 100)) seen.set(r.id, { d: r.data, friend: true });
  }
  const curated = await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "curated", op: "==", value: true }, { field: "status", op: "==", value: "approved" }], DISCOVER_MAX_ITEMS * 2);
  for (const r of curated) if (!seen.has(r.id)) seen.set(r.id, { d: r.data, friend: false });
  if (viewer === "adult") {
    const pub = await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "audience", op: "==", value: "public" }, { field: "status", op: "==", value: "approved" }], DISCOVER_MAX_ITEMS * 2);
    for (const r of pub) if (!seen.has(r.id)) seen.set(r.id, { d: r.data, friend: false });
  }

  const items: PlanItemWire[] = [];
  for (const [planId, { d, friend }] of seen) {
    if (d.ownerId === pid) continue;
    if (d.status !== "approved") continue;
    if (want !== undefined && planCategoryOf(d.category) !== want) continue;
    if (await blocked(env.deps, pid, d.ownerId)) continue;
    const isFriend = friend || friendIds.has(d.ownerId);
    // Audience: friend (friends-only or public) | public + adult viewer | curated public + (adult or suitable for children).
    const publicOk = d.audience === "public" && viewer === "adult";
    const curatedOk = d.curated === true && d.audience === "public" && (viewer === "adult" || d.kidSafe === true);
    if (!isFriend && !publicOk && !curatedOk) continue;
    const owner = isFriend || publicOk ? await cardFor(env.deps, d.ownerId, viewer) : null;
    items.push({
      planId,
      ownerId: d.ownerId,
      status: "approved",
      audience: d.audience,
      ...(d.name?.text && viewer === "adult" ? { name: d.name.text } : {}),
      parts: d.budget?.parts ?? 0,
      publishedAt: d.publishedAt,
      category: planCategoryOf(d.category),
      ...(d.curated === true ? { curated: true } : {}),
      owner,
    });
  }
  items.sort((a, b) => b.publishedAt - a.publishedAt || (a.planId < b.planId ? -1 : 1));
  return ok({ items: items.slice(0, DISCOVER_MAX_ITEMS) });
}

/**
 * `moderationCurate`: moderators only (+ App Check). Adds/removes an approved AND public (human-approved, adult) blueprint or showcase item
 * to/from the curated selection; `kidSafe` = "suitable for children" (under-13s see only these). A child's friends-only content CANNOT be curated
 * (it never reaches strangers): `not_public`. The decision is written to the audit log.
 */
export async function moderationCurate(env: Env, caller: Caller, raw: unknown): Promise<Res<ModerationCurateResponse>> {
  if (!caller.appCheck) return fail("app_check_required");
  if (!caller.moderator) return fail("moderator_required");
  const parsed = ModerationCurateRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const { db, clock } = env.deps;
  const curated = input.curated;
  const kidSafe = curated && input.kidSafe === true;
  const path = input.targetType === "plan" ? paths.plan(input.targetId) : paths.showcase(input.targetId);
  const doc = await db.get<PublishedPlanDoc & ShowcaseEntryDoc>(path);
  if (!doc) return fail("not_found");
  if (curated && doc.status !== "approved") return fail("not_approved");
  if (curated && doc.audience !== "public") return fail("not_public");
  if (curated) {
    const owner = await db.get<PlayerDoc>(paths.player(doc.ownerId));
    // Curation looks at the declared band (studio/verified adult account); it works in `kids` mode too.
    if (!owner || owner.deleted === true || owner.ageBand !== "adult") return fail("not_public");
  }
  await db.update(path, { curated, kidSafe, ...(input.category && input.targetType === "plan" ? { category: input.category } : {}) });
  await db.set(`auditLog/${clock.nowMs()}_${env.deps.ids.random(4)}`, { at: clock.nowMs(), actorUid: caller.uid, action: curated ? (kidSafe ? "curate:kid_safe" : "curate") : "curate:remove", itemId: `${input.targetType}_${input.targetId}` });
  return ok({ curated, kidSafe });
}
