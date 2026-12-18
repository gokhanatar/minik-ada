import { zipSync, strToU8 } from "fflate";
import { EmptyRequest, ExportDataRequest, type DataSummaryResponse, type ExportDataResponse } from "@minik/schema";
import { DELETION, MS, RETENTION } from "../config";
import { fail, ok, toMs, type Caller, type Res } from "../ports";
import { accountBlobPrefixes, COLLECTION_POLICY, playerBlobPrefixes } from "../pure/deletion";
import type { AccountDoc, ConsentDoc, DeletionRequestDoc, DeletionScope, FriendDoc, PlayerDoc, ProfileCard, PublishedPlanDoc, ReactionDoc, ReportDoc, SaveMetaDoc, ShowcaseEntryDoc } from "../types";
import { bandOf, idempotent, isRequestId, paths, rateLimit, requireProfile, storagePaths, type Env } from "./common";

const reqPath = (id: string) => `deletionRequests/${id}`;

/**
 * Creation trigger for `deletionRequests/{id}`. The client may write only `requested` + `immediate:false`
 * (rule); here ownership is verified, the 30-day undo window is computed and the content is hidden IMMEDIATELY.
 */
export async function onDeletionRequested(env: Env, requestId: string): Promise<Res<{ executeAfter: number }>> {
  const { db, clock } = env.deps;
  const r = await db.get<DeletionRequestDoc>(reqPath(requestId));
  if (!r || r.state !== "requested") return fail("invalid");
  // The callable (`accountDelete`) creates the document and processes it itself; the Firestore trigger does not process the same document a second time
  // and does not spend the window/rate limit again.
  if (r.executeAfter !== undefined) return ok({ executeAfter: r.executeAfter });
  const reject = async (code: string): Promise<Res<{ executeAfter: number }>> => {
    await db.delete(reqPath(requestId));
    return fail(code);
  };
  const scope: DeletionScope = r.scope;
  const targets = await resolveTargets(env, r.uid, scope, r.playerId);
  if (!targets) return reject("not_owner");
  const rl = await rateLimit(env.deps, "deletionRequest", r.uid);
  if (!rl.ok) return reject(rl.code);
  const executeAfter = clock.nowMs() + DELETION.graceMs;
  await db.update(reqPath(requestId), { createdAtMs: toMs(r.createdAt) || clock.nowMs(), executeAfter, immediate: false });
  await db.update(paths.account(r.uid), { deletion: { state: "requested", requestId } });
  for (const pid of targets) await hide(env, pid, true);
  return ok({ executeAfter });
}

/** From the email confirmation link: waiver of the 30-day window, within 72 hours at the latest (docs/33 s3.12). */
export async function deletionExpedite(env: Env, input: { requestId: string; uid: string }): Promise<Res<{ executeAfter: number }>> {
  const { db, clock } = env.deps;
  const r = await db.get<DeletionRequestDoc>(reqPath(input.requestId));
  if (!r || r.uid !== input.uid || r.state !== "requested") return fail("invalid");
  const createdAt = r.createdAtMs ?? clock.nowMs();
  const executeAfter = Math.min(r.executeAfter ?? Infinity, Math.max(clock.nowMs(), createdAt + DELETION.immediateMs));
  await db.update(reqPath(input.requestId), { executeAfter, immediate: true });
  return ok({ executeAfter });
}

/** Cancellation within the undo window: the profile becomes visible again (the island is re-approved with the next publish). */
export async function deletionCancel(env: Env, caller: Caller, requestId: string): Promise<Res<void>> {
  const { db, clock } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  const r = await db.get<DeletionRequestDoc>(reqPath(requestId));
  if (!r || r.uid !== caller.uid || r.state !== "requested") return fail("invalid");
  if (clock.nowMs() >= (r.executeAfter ?? 0)) return fail("window_closed");
  const targets = (await resolveTargets(env, r.uid, r.scope, r.playerId)) ?? [];
  for (const pid of targets) await hide(env, pid, false);
  await db.update(reqPath(requestId), { state: "cancelled" });
  await db.update(paths.account(r.uid), { deletion: { state: "none", requestId: null } });
  return ok(undefined);
}

async function resolveTargets(env: Env, uid: string, scope: DeletionScope, playerId: string | null): Promise<string[] | null> {
  const { db } = env.deps;
  const acc = await db.get<AccountDoc>(paths.account(uid));
  if (!acc) return null;
  if (scope === "account") return [...acc.profiles];
  if (!playerId || !acc.profiles.includes(playerId)) return null;
  return [playerId];
}

/** While deletion is pending, the profile is invisible to others (child protection: visibility is turned off immediately). */
async function hide(env: Env, pid: string, hidden: boolean): Promise<void> {
  const { db } = env.deps;
  const p = await db.get<PlayerDoc>(paths.player(pid));
  if (!p) return;
  await db.update(paths.player(pid), { deleted: hidden, ...(hidden ? { visibility: "private" } : {}) });
  if (await db.get<ProfileCard>(paths.profile(pid))) await db.update(paths.profile(pid), { hidden });
  if (hidden && (await db.get(paths.island(pid)))) await db.update(paths.island(pid), { status: "hidden", visibility: "private" });
}

/** Deletes all data of a single profile according to the `COLLECTION_POLICY` manifest. */
export async function purgePlayer(env: Env, pid: string, uid: string): Promise<{ docs: number; blobs: number }> {
  const { db, blobs } = env.deps;
  let docs = 0;
  let nBlobs = 0;
  // File prefixes are collected BEFORE the documents are deleted (once documents are deleted the blueprint/showcase IDs are lost and the files would be orphaned).
  const plans = await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "ownerId", op: "==", value: pid }]);
  const entries = await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: pid }]);
  const prefixes = [...plans.map((pl) => `plans/${pl.id}/`), ...entries.map((e) => `showcase/${e.id}/`), ...playerBlobPrefixes(pid)];
  // Stickers left on others' showcase items (subcollection `stickers`): they go with the player.
  for (const st of await db.queryGroup("stickers", [{ field: "fromPlayerId", op: "==", value: pid }])) {
    await db.delete(st.path);
    docs++;
  }
  // Friendship and block entries on the other side: immediately when the friendship ends (docs/33 s4).
  for (const f of await db.query(`players/${pid}/friends`)) {
    await db.delete(paths.friend(f.id, pid));
    await db.delete(paths.block(f.id, pid));
  }
  for (const [col, pol] of Object.entries(COLLECTION_POLICY)) {
    if (pol.kind === "player-tree") docs += await db.deleteTree(`${col}/${pid}`);
    else if (pol.kind === "doc-by-player") docs += await db.deleteTree(`${col}/${pid}`);
    else if (pol.kind === "by-field") {
      for (const f of pol.fields) for (const d of await db.query(col, [{ field: f, op: "==", value: pid }])) docs += await db.deleteTree(`${col}/${d.id}`);
    }
  }
  // Purchase records are retained for legal reasons; the identity field is cleared.
  for (const d of await db.query("purchases", [{ field: "playerId", op: "==", value: pid }])) await db.update(`purchases/${d.id}`, { playerId: "" });
  // In the moderation queue the owner's identity is anonymized.
  for (const d of await db.query("moderationQueue", [{ field: "ownerId", op: "==", value: pid }])) await db.update(`moderationQueue/${d.id}`, { ownerId: "" });
  for (const d of await db.query("appeals", [{ field: "ownerId", op: "==", value: pid }])) await db.update(`appeals/${d.id}`, { ownerId: "" });
  for (const prefix of prefixes) {
    for (const f of await blobs.list(prefix)) {
      await blobs.delete(f.path);
      nBlobs++;
    }
  }
  // The consent record is under the account.
  docs += await db.deleteTree(paths.consent(uid, pid));
  return { docs, blobs: nBlobs };
}

/** Scheduled `processDeletions`: deletion requests whose window has expired. Re-runnable (idempotent). */
export async function processDeletions(env: Env): Promise<number> {
  const { db, blobs, clock, log } = env.deps;
  const due = await db.query<DeletionRequestDoc>("deletionRequests", [
    { field: "state", op: "==", value: "requested" },
    { field: "executeAfter", op: "<=", value: clock.nowMs() },
  ]);
  let done = 0;
  for (const { id, data: r } of due) {
    const acc = await db.get<AccountDoc>(paths.account(r.uid));
    const targets = acc ? ((await resolveTargets(env, r.uid, r.scope, r.playerId)) ?? []) : [];
    for (const pid of targets) await purgePlayer(env, pid, r.uid);
    if (acc && r.scope === "profile") {
      await db.update(paths.account(r.uid), { profiles: acc.profiles.filter((p) => !targets.includes(p)), deletion: { state: "none", requestId: null } });
    }
    if (r.scope === "account") {
      for (const prefix of accountBlobPrefixes(r.uid)) for (const f of await blobs.list(prefix)) await blobs.delete(f.path);
      await db.deleteTree(paths.account(r.uid));
      await env.auth.deleteUser(r.uid).catch((e: unknown) => log.warn("auth_delete_failed", { uid: r.uid, e: String(e) }));
    }
    await db.update(reqPath(id), { state: "done", doneAt: clock.nowMs() });
    done++;
  }
  return done;
}

/** Counts of the profile's data on the server (shared by the review summary and the download dump). Contains no one else's data. */
async function countsOf(env: Env, pid: string): Promise<DataSummaryResponse["counts"]> {
  const { db, blobs } = env.deps;
  const n = async (col: string, field: string, extra: Array<{ field: string; op: "=="; value: unknown }> = []): Promise<number> => (await db.query(col, [{ field, op: "==", value: pid }, ...extra], 1000)).length;
  const meta = await db.get<SaveMetaDoc>(paths.saveMeta(pid));
  const conflicts = (await blobs.list(`saves/${pid}/conflict/`)).length;
  const pendingOut = await n("friendRequests", "fromPlayerId", [{ field: "state", op: "==", value: "pending_parent" }]);
  const pendingIn = await n("friendRequests", "toPlayerId", [{ field: "state", op: "==", value: "pending_parent" }]);
  return {
    friends: (await db.query<FriendDoc>(`players/${pid}/friends`, [{ field: "status", op: "==", value: "active" }], 1000)).length,
    pendingRequests: pendingOut + pendingIn,
    blocked: (await db.query(`players/${pid}/blocks`, [], 1000)).length,
    visitsMade: await n("visits", "visitorId"),
    stickersReceived: (await db.query<ReactionDoc>("reactions", [{ field: "toPlayerId", op: "==", value: pid }], 1000)).length,
    reportsFiled: (await db.query<ReportDoc>("reports", [{ field: "reporterPid", op: "==", value: pid }], 1000)).length,
    plansPublished: await n("publishedBlueprints", "ownerId"),
    backups: (meta?.history.length ?? 0) + conflicts,
  };
}

/**
 * Parent area "review data" (docs/33 s3.12, compliance C-04): a summary of the profile on the server. Works even if consent was withdrawn
 * (the right to review does not depend on consent); owner only. No one else's data (friend cards, visitor IDs).
 */
export async function dataSummary(env: Env, caller: Caller, raw?: unknown): Promise<Res<DataSummaryResponse>> {
  const { db } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  if (!EmptyRequest.safeParse(raw ?? {}).success) return fail("bad_request");
  const pid = me.value.id;
  const card = await db.get<ProfileCard>(paths.profile(pid));
  const consent = await db.get<ConsentDoc>(paths.consent(caller.uid, pid));
  const features = { cloudSave: consent?.features.cloudSave === true, friendsVisit: consent?.features.friendsVisit === true, receiveStickers: consent?.features.receiveStickers === true, publishPlans: consent?.features.publishPlans === true };
  return ok({
    profile: { ageBand: bandOf(env, me.value), createdAt: me.value.createdAt, visibility: me.value.visibility, card: card ? { nick: card.nick, emblem: card.emblem, snapshotVer: card.snapshotVer, thumbPath: card.thumbPath, ...(card.nickText ? { nickText: card.nickText } : {}) } : null },
    consent: consent ? { state: consent.state, features, policyVersion: consent.policyVersion, method: consent.method, at: consent.at } : null,
    counts: await countsOf(env, pid),
    hasCloudSave: (await db.get(paths.saveMeta(pid))) !== undefined,
  });
}

/**
 * `exportData`: user data download package (zip). Contains no one else's data. Works even if consent was withdrawn
 * (right of access/portability). The rate limit is not spent on a retry with the same `requestId`.
 */
export async function exportData(env: Env, caller: Caller, raw: unknown): Promise<Res<ExportDataResponse>> {
  const { db, blobs, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ExportDataRequest.safeParse(raw);
  if (!parsed.success) return fail(isRequestId((raw as { requestId?: unknown } | null)?.requestId) ? "bad_request" : "bad_request_id");
  const input = parsed.data;
  return idempotent<ExportDataResponse>(env.deps, caller.uid, input.requestId, async () => {
    const rl = await rateLimit(env.deps, "exportData", caller.uid);
    if (!rl.ok) return rl;
    const pid = me.value.id;
    const acc = await db.get<AccountDoc>(paths.account(caller.uid));
    const consent = await db.get<ConsentDoc>(paths.consent(caller.uid, pid));
    const card = await db.get<ProfileCard>(paths.profile(pid));
    const wallet = await db.get(paths.pearlBalance(pid));
    const ents = await db.get(paths.entitlements(pid));
    const dump = {
      exportedAt: clock.nowMs(),
      account: acc ? { locale: acc.locale, policyVersion: acc.policyVersion, createdAt: acc.createdAt } : null,
      player: { id: pid, ageBand: bandOf(env, me.value), createdAt: me.value.createdAt, visibility: me.value.visibility },
      profile: card,
      consent,
      counts: await countsOf(env, pid),
      pearls: wallet,
      entitlements: ents,
    };
    const files: Record<string, Uint8Array> = {
      "README.txt": strToU8("Minik veri indirme paketi. save/current.minik dosyasini oyunda 'Ice aktar' ile acabilirsin.\n"),
      "data.json": strToU8(JSON.stringify(dump, null, 2)),
    };
    const save = await blobs.get(storagePaths.current(pid));
    if (save) files["save/current.minik"] = save;
    const zip = zipSync(files, { level: 6 });
    const path = storagePaths.exportZip(caller.uid, input.requestId);
    await blobs.put(path, zip, "application/zip");
    return ok({ path, bytes: zip.length });
  });
}

export interface CleanupReport {
  docs: Record<string, number>;
  blobs: Record<string, number>;
}

/**
 * Scheduled `cleanupDaily` (docs/40 s3.10, docs/33 s3.11 retention table, compliance U-03). The table and periods live in the `RETENTION` / `DELETION`
 * constants; this job is the PRIMARY cleanup, while the Firestore TTL fields (`expireAt`, `pure/retention.ts`) and the Storage lifecycle rule
 * (`apps/server/storage-lifecycle.json`) are only BACKUP nets in case the job fails (period + `ttlGraceMs`). Re-runnable.
 *
 * | Data | Period | Key |
 * |---|---|---|
 * | visit records | 30 days | `visits.createdAtMs` |
 * | stickers (+ inbox) | at most 180 days | `reactions.createdAtMs` |
 * | reports | 1 year | `reports.createdAtMs` |
 * | decision records (queue, decision, appeal, audit log) | 1 year | `decidedAt` / `at` / `createdAt` |
 * | showcase item + photo + reactions | end of week + 52 weeks | `showcaseEntries.expireAt` |
 * | conflict backups | 30 days | blob write time |
 * | deleted account/profile data | 30-day undo + at most 60 days | `processDeletions` + orphan scan |
 */
export async function runCleanup(env: Env): Promise<CleanupReport> {
  const { db, blobs, clock, log } = env.deps;
  const now = clock.nowMs();
  const rep: CleanupReport = { docs: {}, blobs: {} };
  const count = (col: string, n: number): void => {
    rep.docs[col] = (rep.docs[col] ?? 0) + n;
  };
  const sweep = async (col: string, field: string, cutoff: number, extra: Array<{ field: string; op: "=="; value: unknown }> = [], after?: (id: string, data: Record<string, unknown>) => Promise<void>): Promise<void> => {
    const old = await db.query<Record<string, unknown>>(col, [{ field, op: "<", value: cutoff }, ...extra], 500);
    for (const d of old) {
      await after?.(d.id, d.data);
      await db.deleteTree(`${col}/${d.id}`);
    }
    count(col, old.length);
  };
  await sweep("visits", "createdAtMs", now - RETENTION.visitsMs);
  // Sticker: the inbox row (`players/{p}/inbox/{id}`) has the SAME lifetime as the reaction; it must not be orphaned.
  await sweep("reactions", "createdAtMs", now - RETENTION.reactionsMs, [], async (id, data) => {
    if (typeof data["toPlayerId"] === "string") await db.delete(`players/${data["toPlayerId"]}/inbox/${id}`);
  });
  await sweep("pairings", "expiresAt", now - RETENTION.pairingMs);
  await sweep("parentCodes", "expiresAt", now - RETENTION.pairingMs);
  await sweep("idempotency", "at", now - RETENTION.idempotencyMs);
  await sweep("rateLimits", "windowStart", now - MS.day);
  await sweep("reports", "createdAtMs", now - RETENTION.reportsMs);
  await sweep("deletionRequests", "doneAt", now - 90 * MS.day);
  // Decision records 1 year (docs/33 s3.11 "Reports and decisions"): queue (only decided), decision, appeal (only closed), audit log.
  const recCut = now - RETENTION.moderationRecordsMs;
  await sweep("moderationQueue", "enqueuedAt", recCut, [{ field: "state", op: "==", value: "decided" }]);
  await sweep("moderationDecisions", "at", recCut);
  const oldAppeals = await db.query<{ status?: string }>("appeals", [{ field: "createdAt", op: "<", value: recCut }], 500);
  for (const a of oldAppeals) if (a.data.status !== "open") await db.deleteTree(`appeals/${a.id}`);
  count("appeals", oldAppeals.filter((a) => a.data.status !== "open").length);
  await sweep("auditLog", "at", recCut);
  // Showcase: items whose publishing week + archive period has expired (document + reactions + photo).
  await sweep("showcaseEntries", "expireAt", now, [], async (id) => {
    await blobs.delete(storagePaths.showcasePhoto(id));
  });
  // Requests whose pending parental consent expired are first `expired`, then deleted.
  const pending = await db.query<{ expiresAt: number }>("friendRequests", [{ field: "expiresAt", op: "<", value: now }, { field: "state", op: "==", value: "pending_parent" }], 500);
  for (const d of pending) await db.update(`friendRequests/${d.id}`, { state: "expired" });
  rep.docs["friendRequests"] = pending.length;
  const gone = await db.query("friendRequests", [{ field: "expiresAt", op: "<", value: now - RETENTION.pendingMs }], 500);
  for (const d of gone) await db.delete(`friendRequests/${d.id}`);
  // Device entries unused for a long time (180 days).
  const idle = await db.queryGroup("devices", [{ field: "lastSyncAt", op: "<", value: now - RETENTION.deviceIdleMs }], 500);
  for (const d of idle) await db.delete(d.path);
  rep.docs["devices"] = idle.length;
  // Make it visible if the deletion job stalls: a pending request older than 60 days (the latest deletion including backups, docs/33 s3.12).
  const stuck = await db.query("deletionRequests", [{ field: "state", op: "==", value: "requested" }, { field: "executeAfter", op: "<", value: now - (DELETION.backupPurgeMs - DELETION.graceMs) }], 100);
  rep.docs["stuckDeletions"] = stuck.length;
  if (stuck.length > 0) log.error("deletion_overdue", { n: stuck.length });

  const sweepBlobs = async (key: string, prefix: string, match: RegExp, maxAgeMs: number): Promise<void> => {
    let n = 0;
    for (const f of await blobs.list(prefix)) {
      if (match.test(f.path) && now - f.updatedAt > maxAgeMs) {
        await blobs.delete(f.path);
        n++;
      }
    }
    rep.blobs[key] = n;
  };
  await sweepBlobs("incoming", "saves/", /\/incoming\//, RETENTION.incomingMs);
  await sweepBlobs("conflict", "saves/", /\/conflict\//, RETENTION.conflictMs);
  await sweepBlobs("planIncoming", "plans-incoming/", /.*/, RETENTION.incomingMs);
  await sweepBlobs("showcaseIncoming", "showcase-incoming/", /.*/, RETENTION.incomingMs);
  await sweepBlobs("analytics", "analytics/", /.*/, RETENTION.analyticsMs);
  await sweepBlobs("exports", "exports/", /.*/, RETENTION.exportMs);
  await sweepBlobs("review", "review/", /.*/, RETENTION.reviewImagesMs);

  // Orphan files (deleted account/profile, withdrawn publication): a file with no owner/document is deleted after 1 day. Deletion is
  // already done by `purgePlayer`; this scan guards against partial failures and old-version data ("at most 60 days including backups").
  const orphan = async (key: string, prefix: string, owned: (path: string) => string | null): Promise<void> => {
    let n = 0;
    for (const f of await blobs.list(prefix)) {
      if (now - f.updatedAt <= RETENTION.incomingMs) continue;
      const doc = owned(f.path);
      if (doc !== null && (await db.get(doc)) === undefined) {
        await blobs.delete(f.path);
        n++;
      }
    }
    rep.blobs[key] = n;
  };
  const keyed = (re: RegExp, doc: (id: string) => string) => (p: string): string | null => {
    const id = re.exec(p)?.[1];
    return id ? doc(id) : null;
  };
  await orphan("orphanSaves", "saves/", keyed(/^saves\/([^/]+)\//, paths.player));
  await orphan("orphanSnapshots", "snapshots/", keyed(/^snapshots\/([^/]+)\//, paths.player));
  await orphan("orphanPlans", "plans/", keyed(/^plans\/([^/]+)\//, paths.plan));
  await orphan("orphanShowcase", "showcase/", keyed(/^showcase\/([^/]+)\//, paths.showcase));
  return rep;
}
