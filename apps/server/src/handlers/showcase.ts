import {
  inspectShowcasePhoto,
  planRejectKind,
  ShowcaseListRequest,
  ShowcaseReactRequest,
  ShowcaseRemoveRequest,
  ShowcaseSubmitRequest,
  SHOWCASE_PER_WEEK,
  weekEndMs,
  weekOfMs,
  type ShowcaseItemWire,
  type ShowcaseListResponse,
  type ShowcaseSubmitResponse,
} from "@minik/schema";
import { ACCOUNT_AGE_MIN, RETENTION, STICKER_IDS, type AgeBand } from "../config";
import { fail, ok, type Caller, type Deps, type Res } from "../ports";
import { buildQueueDoc } from "../shared/moderation-queue";
import type { FriendDoc, ModerationQueueItem, PlayerDoc, PublishedPlanDoc, ShowcaseEntryDoc, ShowcaseReactionDoc } from "../types";
import { bandOf, hasConsent, idempotent, paths, rateLimit, requireProfile, storagePaths, type Env } from "./common";
import { blocked, cardFor } from "./social";

/**
 * Weekly theme showcase (B5; ADR 0010, docs/28 §3.7, docs/32 §3.7, docs/33). THE SERVER IS AUTHORITATIVE; the client only asks.
 *
 * - Submission: one's own LIVE blueprint (`showcaseSubmit`) or an in-game photo (Storage upload -> `showcasePhotoPublish`). Under 13: the parental
 *   consent scope (`publishPlans`, verified parental consent) is required; photos ALWAYS go through human review; a `public` audience is only for
 *   verified adults and always with human review. Rate limit + per-week cap. There are NO scores/rankings/votes.
 * - Visibility (`canSee`): approved + no block + (friend | `public` and an adult viewer | curated and an adult viewer or the item "suitable for
 *   children"). Under-13 and 13-17 cannot see `public`; an unapproved item is never visible to anyone but its owner.
 * - When the week changes, the old showcase moves to the ARCHIVE (readable; no new reactions); archive and TTL period is `RETENTION.showcaseArchiveMs`.
 * - Reactions are preset stickers only (`stickerLeave` pattern); one per item per viewer; never shown as a number anywhere
 *   (the owner only receives the KINDS of stickers received).
 */

const SHOWCASE_INCOMING = /^showcase-incoming\/([0-9a-f-]{36})\/([A-Za-z0-9_-]{8,40})\.jpg$/;
const queueId = (entryId: string): string => `showcase_${entryId}`;
/** Number of weeks scanned in the archive (public/curated queries work by week equality). */
const ARCHIVE_WEEKS = 8;

const expireAtFor = (week: number): number => weekEndMs(week) + RETENTION.showcaseArchiveMs + RETENTION.ttlGraceMs;

export type ShowcasePhotoResult = { entryId: string; status: ShowcaseEntryDoc["status"] };

/**
 * Storage trigger `showcasePhotoPublish`. `audience` comes from the object metadata. Decision: ALWAYS `pending` (human); rejection reasons
 * are mapped to categories (`planRejectKind`): corrupt/EXIF/size -> `plan`, rate/week limit/account age -> `limit`, no consent -> `consent`.
 */
export async function showcasePhotoPublish(env: Env, path: string, audience: "friends" | "public"): Promise<Res<ShowcasePhotoResult>> {
  const { db, blobs, clock } = env.deps;
  const m = SHOWCASE_INCOMING.exec(path);
  if (!m) return fail("bad_path");
  const pid = m[1]!;
  const entryId = m[2]!;
  const now = clock.nowMs();
  const week = weekOfMs(now);
  const reject = async (code: string, detail?: string): Promise<Res<ShowcasePhotoResult>> => {
    const doc: Partial<ShowcaseEntryDoc> & { reason: string } = { ownerId: pid, week, kind: "photo", status: "rejected", audience, publishedAt: now, ownerBand: "under_13", reason: code, expireAt: expireAtFor(week) };
    await db.set(paths.showcase(entryId), doc);
    await blobs.delete(path);
    return fail(code, detail);
  };
  const existing = await db.get<ShowcaseEntryDoc>(paths.showcase(entryId));
  if (existing && existing.ownerId !== pid) {
    await blobs.delete(path);
    return fail("entry_id_taken");
  }
  if (existing && existing.status !== "rejected") {
    await blobs.delete(path);
    return ok({ entryId, status: existing.status });
  }
  const player = await db.get<PlayerDoc>(paths.player(pid));
  if (!player || player.deleted === true) return reject("no_player");
  if (!(await hasConsent(env.deps, player.ownerUid, pid, "publishPlans"))) return reject("consent_required");
  if (now - player.createdAt < (env.planMinAgeMs ?? ACCOUNT_AGE_MIN.planPublishMs)) return reject("account_too_new");
  const band = bandOf(env, player);
  if (audience === "public" && !(band === "adult" && player.flags["adultVerified"] === true)) return reject("public_not_allowed");
  const bytes = await blobs.get(path);
  if (!bytes) return fail("missing");
  const rl = await rateLimit(env.deps, "showcaseSubmit", pid);
  if (!rl.ok) return reject(rl.code);
  if ((await weekCount(env.deps, pid, week)) >= SHOWCASE_PER_WEEK) return reject("week_limit");
  const check = inspectShowcasePhoto(bytes);
  if (!check.ok) return reject(check.code);

  const dest = storagePaths.showcasePhoto(entryId);
  await blobs.move(path, dest);
  const doc: ShowcaseEntryDoc = { ownerId: pid, week, kind: "photo", storagePath: dest, bytes: bytes.length, status: "pending", audience, publishedAt: now, ownerBand: band, expireAt: expireAtFor(week) };
  await db.set(paths.showcase(entryId), doc);
  const item: ModerationQueueItem = { ...buildQueueDoc({ targetType: "showcase", targetId: entryId, ownerId: pid, reason: "showcase_submit", high: audience === "public", ownerAgeBand: band, audience, nowMs: now }), reviewImagePaths: [dest] };
  await db.set(paths.queue(queueId(entryId)), item);
  return ok({ entryId, status: "pending" });
}

/** The owner's (non-rejected) item count this week. */
async function weekCount(deps: Deps, pid: string, week: number): Promise<number> {
  const rows = await deps.db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: pid }], 200);
  return rows.filter((r) => r.data.week === week && r.data.status !== "rejected").length;
}

/** `showcaseSubmit`: submits one's own live blueprint to this week's showcase. */
export async function showcaseSubmit(env: Env, caller: Caller, raw: unknown): Promise<Res<ShowcaseSubmitResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ShowcaseSubmitRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const { db, clock, ids } = env.deps;
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "publishPlans"))) return fail("consent_required");
  const audience = input.audience ?? "friends";
  const band = bandOf(env, me.value);
  if (audience === "public" && !(band === "adult" && me.value.flags["adultVerified"] === true)) return fail("public_not_allowed");
  return idempotent<ShowcaseSubmitResponse>(env.deps, caller.uid, input.requestId, async () => {
    const plan = await db.get<PublishedPlanDoc>(paths.plan(input.planId));
    if (!plan || plan.ownerId !== me.value.id) return fail("not_found");
    if (plan.status !== "approved") return fail("plan_not_approved");
    // A public showcase is based only on a public (human-approved) blueprint; a friends' blueprint is not carried to strangers.
    if (audience === "public" && plan.audience !== "public") return fail("plan_not_public");
    const now = clock.nowMs();
    const week = weekOfMs(now);
    const mine = await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: me.value.id }], 200);
    const live = mine.filter((r) => r.data.week === week && r.data.status !== "rejected");
    if (live.some((r) => r.data.planId === input.planId)) return fail("already_submitted");
    if (live.length >= SHOWCASE_PER_WEEK) return fail("week_limit");
    const rl = await rateLimit(env.deps, "showcaseSubmit", me.value.id);
    if (!rl.ok) return rl;
    // The blueprint is already approved: the friend audience goes live immediately; `public` gets human review again (the showcase surface is a different audience).
    const status: ShowcaseEntryDoc["status"] = audience === "public" ? "pending" : "approved";
    const entryId = ids.random(10);
    const doc: ShowcaseEntryDoc = { ownerId: me.value.id, week, kind: "plan", planId: input.planId, status, audience, publishedAt: now, ownerBand: band, expireAt: expireAtFor(week) };
    await db.set(paths.showcase(entryId), doc);
    if (status === "pending") {
      await db.set(paths.queue(queueId(entryId)), buildQueueDoc({ targetType: "showcase", targetId: entryId, ownerId: me.value.id, reason: "showcase_submit", high: true, ownerAgeBand: band, audience, nowMs: now }));
    }
    return ok({ entryId, week, status });
  });
}

/** Audience decision: whether this viewer can see this item (excluding the owner; the owner always sees it). The server is authoritative. */
async function canSee(deps: Deps, viewer: { id: string; band: AgeBand }, e: ShowcaseEntryDoc, cache: Map<string, boolean>): Promise<boolean> {
  if (e.ownerId === viewer.id) return true;
  if (e.status !== "approved") return false;
  if (e.kind === "plan") {
    const plan = await deps.db.get<PublishedPlanDoc>(paths.plan(e.planId ?? ""));
    if (!plan || plan.status !== "approved" || plan.ownerId !== e.ownerId) return false;
  }
  let friend = cache.get(e.ownerId);
  if (friend === undefined) {
    friend = (await deps.db.get<FriendDoc>(paths.friend(viewer.id, e.ownerId)))?.status === "active";
    cache.set(e.ownerId, friend);
  }
  if (friend) return !(await blocked(deps, viewer.id, e.ownerId));
  if (await blocked(deps, viewer.id, e.ownerId)) return false;
  if (e.audience === "public" && e.ownerBand === "adult" && viewer.band === "adult") return true;
  // Curated selection (only public, human-approved items): adults see all of them, under-13 and 13-17 only those marked "suitable for children".
  if (e.curated === true && e.audience === "public" && (viewer.band === "adult" || e.kidSafe === true)) return true;
  return false;
}

async function stickersOf(deps: Deps, entryId: string): Promise<number[]> {
  const rows = await deps.db.query<ShowcaseReactionDoc>(`showcaseEntries/${entryId}/stickers`, [], 100);
  return [...new Set(rows.map((r) => r.data.sticker))].sort((a, b) => a - b);
}

/** `showcaseList({scope})`. */
export async function showcaseList(env: Env, caller: Caller, raw: unknown): Promise<Res<ShowcaseListResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ShowcaseListRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const { db, clock } = env.deps;
  const scope = parsed.data.scope;
  const pid = me.value.id;
  const viewer = { id: pid, band: bandOf(env, me.value) };
  const week = weekOfMs(clock.nowMs());
  if (scope !== "mine" && !(await hasConsent(env.deps, caller.uid, pid, "friendsVisit"))) return fail("consent_required");

  const now = clock.nowMs();
  // An item whose lifetime (end of week + 52 weeks) has expired is invisible even if the cleanup job has not deleted it yet (time correctness does not depend on the cleanup schedule).
  const inScope = (e: ShowcaseEntryDoc): boolean => (e.expireAt === undefined || e.expireAt > now) && (scope === "week" ? e.week === week : scope === "archive" ? e.week < week : true);
  const found = new Map<string, ShowcaseEntryDoc>();
  const add = (id: string, e: ShowcaseEntryDoc): void => {
    if (inScope(e)) found.set(id, e);
  };
  // My own items (any state; in the `archive` scope only approved ones are shown, below).
  for (const r of await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: pid }], 200)) add(r.id, r.data);
  if (scope !== "mine") {
    // My friends' approved items.
    const friends = await db.query<FriendDoc>(`players/${pid}/friends`, [{ field: "status", op: "==", value: "active" }], 200);
    for (const f of friends) for (const r of await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: f.id }, { field: "status", op: "==", value: "approved" }], 200)) add(r.id, r.data);
    // Public (adult viewer) and curated: by week equality (in the archive, the last `ARCHIVE_WEEKS` weeks).
    const weeks = scope === "week" ? [week] : Array.from({ length: ARCHIVE_WEEKS }, (_, i) => week - 1 - i);
    for (const w of weeks) {
      if (viewer.band === "adult") for (const r of await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "audience", op: "==", value: "public" }, { field: "status", op: "==", value: "approved" }, { field: "week", op: "==", value: w }], 200)) add(r.id, r.data);
      for (const r of await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "curated", op: "==", value: true }, { field: "status", op: "==", value: "approved" }, { field: "week", op: "==", value: w }], 200)) add(r.id, r.data);
    }
  }

  const cache = new Map<string, boolean>();
  const items: ShowcaseItemWire[] = [];
  for (const [entryId, e] of found) {
    const own = e.ownerId === pid;
    // Archive: approved only (my own rejected/pending old items are not listed either; in the `mine` scope everything is visible).
    if (scope === "archive" && e.status !== "approved") continue;
    if (!(await canSee(env.deps, viewer, e, cache))) continue;
    let status: ShowcaseItemWire["status"] = e.status;
    let parts: number | undefined;
    if (e.kind === "plan") {
      const plan = await db.get<PublishedPlanDoc>(paths.plan(e.planId ?? ""));
      parts = plan?.budget?.parts;
      // If the linked blueprint is no longer live (hidden due to reports / withdrawn): "hidden" to the owner, invisible to others (canSee already filtered it out).
      if (own && e.status === "approved" && (!plan || plan.status !== "approved")) status = "hidden";
    }
    const owner = own ? undefined : e.curated === true && !(await isFriend(env.deps, pid, e.ownerId)) ? null : await cardFor(env.deps, e.ownerId, viewer.band);
    const mySticker = own ? undefined : (await db.get<ShowcaseReactionDoc>(paths.showcaseSticker(entryId, pid)))?.sticker;
    items.push({
      entryId,
      ownerId: e.ownerId,
      week: e.week,
      kind: e.kind,
      ...(e.planId ? { planId: e.planId } : {}),
      status,
      audience: e.audience,
      ...(parts !== undefined ? { parts } : {}),
      publishedAt: e.publishedAt,
      ...(own && e.status === "rejected" ? { reason: planRejectKind(e.reason) } : {}),
      ...(owner !== undefined ? { owner } : {}),
      ...(own ? { mine: true as const, received: await stickersOf(env.deps, entryId) } : {}),
      ...(mySticker !== undefined ? { myReaction: mySticker } : {}),
    });
  }
  items.sort((a, b) => b.publishedAt - a.publishedAt || (a.entryId < b.entryId ? -1 : 1));
  return ok({ week, items });
}

const isFriend = async (deps: Deps, a: string, b: string): Promise<boolean> => (await deps.db.get<FriendDoc>(paths.friend(a, b)))?.status === "active";

/**
 * `showcaseReact`: preset sticker. Only on this week's items that you can see and that belong to someone else; one per item (it can change). An archived item gives `archived`.
 * If the owner does not accept stickers (`receiveStickers` off), it is silently `rejected` (the sender does not learn why).
 */
export async function showcaseReact(env: Env, caller: Caller, raw: unknown): Promise<Res<Record<string, never>>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ShowcaseReactRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  if (STICKER_IDS[input.sticker] === undefined) return fail("bad_sticker");
  const { db, clock } = env.deps;
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  // The cached result is a Firestore document: an `undefined` value cannot be written, so an empty object is returned (wire contract `{}`).
  return idempotent<Record<string, never>>(env.deps, caller.uid, input.requestId, async () => {
    const e = await db.get<ShowcaseEntryDoc>(paths.showcase(input.entryId));
    if (!e) return fail("not_found");
    if (e.ownerId === me.value.id) return fail("own_entry");
    const viewer = { id: me.value.id, band: bandOf(env, me.value) };
    if (!(await canSee(env.deps, viewer, e, new Map()))) return fail("not_found");
    const now = clock.nowMs();
    if (e.week !== weekOfMs(now)) return fail("archived");
    const owner = await db.get<PlayerDoc>(paths.player(e.ownerId));
    if (!owner || owner.deleted === true || !(await hasConsent(env.deps, owner.ownerUid, e.ownerId, "receiveStickers"))) return fail("rejected");
    const rl = await rateLimit(env.deps, "showcaseReact", me.value.id);
    if (!rl.ok) return rl;
    const doc: ShowcaseReactionDoc = { fromPlayerId: me.value.id, sticker: input.sticker, at: now };
    await db.set(paths.showcaseSticker(input.entryId, me.value.id), doc);
    return ok({});
  });
}

/** `showcaseRemove`: the owner withdraws the item immediately (document + reactions + file + open review entry). */
export async function showcaseRemove(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ShowcaseRemoveRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const e = await env.deps.db.get<ShowcaseEntryDoc>(paths.showcase(parsed.data.entryId));
  if (!e || e.ownerId !== me.value.id) return fail("not_found");
  await removeEntry(env.deps, parsed.data.entryId);
  return ok(undefined);
}

/** Removes the item entirely (owner withdrawal, blueprint withdrawal, deletion). Repeatable. */
export async function removeEntry(deps: Deps, entryId: string): Promise<void> {
  const { db, blobs } = deps;
  await blobs.delete(storagePaths.showcasePhoto(entryId));
  await db.deleteTree(paths.showcase(entryId));
  for (const qid of [queueId(entryId), `report_showcase_${entryId}`]) {
    const q = await db.get<ModerationQueueItem>(paths.queue(qid));
    if (q && q.state !== "decided") await db.delete(paths.queue(qid));
  }
}

/** Removes all showcase items linked to a blueprint (when the blueprint is withdrawn). */
export async function removeEntriesOfPlan(deps: Deps, ownerId: string, planId: string): Promise<number> {
  const rows = await deps.db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: ownerId }], 200);
  let n = 0;
  for (const r of rows) {
    if (r.data.planId === planId) {
      await removeEntry(deps, r.id);
      n++;
    }
  }
  return n;
}
