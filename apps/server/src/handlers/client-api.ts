import { sha256, toHex } from "@minik/core";
import {
  AccountDeleteRequest,
  BackupRestoreRequest,
  ConsentGetRequest,
  ConsentRequestRequest,
  ConsentScopesRequest,
  consentModeFor,
  FriendBlockRequest,
  ModerationCheckRequest,
  ReportRequest,
  StickerDismissRequest,
  StickerLeaveRequest,
  SyncResolveRequest,
  VisitRecordRequest,
  type BackupListResponse,
  type AccountDeleteResponse,
  type BackupRestoreResponse,
  type ConsentGetResponse,
  type ConsentRequestResponse,
  type ConsentScopesResponse,
  type EmptyResponse,
  type ModerationCheckResponse,
  type ReportResponse,
  type StickerLeaveResponse,
  type SyncResolveResponse,
} from "@minik/schema";
import { CONSENT_FEATURES, STICKER_IDS, VISIBILITIES, type ConsentFeature, type Visibility } from "../config";
import { fail, ok, type Caller, type Res } from "../ports";
import { checkNameServer } from "../pure/moderation";
import type { AccountDoc, ConsentDoc, DeletionRequestDoc, DeviceDoc, IslandMetaDoc, PlayerDoc, ReactionDoc, ReportDoc, SaveMetaDoc, VisitDoc } from "../types";
import { VpcUnavailableError } from "../vpc/provider";
import { consentReconcile } from "./account";
import { bandOf, hasConsent, idempotent, isRequestId, paths, rateLimit, requireProfile, storagePaths, type Env } from "./common";
import { onDeletionRequested } from "./lifecycle";
import { onReportCreated } from "./moderation";
import { friendRemove, onReactionCreated, onVisitCreated } from "./social";
import { mergeVv, metaOfStoredSave } from "./sync";

/**
 * The remaining callable handlers in the client contract (packages/services-firebase `CallableName`).
 * Names and paths match the client one to one; write permissions on the rules side do not change (all via the Admin SDK).
 */

export async function consentGet(env: Env, caller: Caller, raw?: unknown): Promise<Res<ConsentGetResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  // The request names the active profile; it must match the `pid` in the token (another profile's consent cannot be read).
  if (raw !== undefined) {
    const parsed = ConsentGetRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    if (parsed.data.playerId !== me.value.id) return fail("not_owner");
  }
  // If there is a pending VPC session, ask the provider (webhook delay / fake verification on the emulator).
  await consentReconcile(env, caller.uid, me.value.id);
  const doc = await env.deps.db.get<ConsentDoc>(paths.consent(caller.uid, me.value.id));
  if (!doc) return ok(null);
  // Wire format: missing keys are `false`; server-specific fields (`requested`, `approved`, VPC session) do not go out.
  return ok(wireRecord(doc));
}

type Scopes = Partial<Record<ConsentFeature, boolean>>;
type LooseScopes = { [K in ConsentFeature]?: boolean | undefined };
const allScopes = (src: LooseScopes): Record<ConsentFeature, boolean> => Object.fromEntries(CONSENT_FEATURES.map((f) => [f, src[f] === true])) as Record<ConsentFeature, boolean>;
/** Only scopes that are `true`. */
const onlyTrue = (src: LooseScopes): Scopes => Object.fromEntries(CONSENT_FEATURES.filter((f) => src[f] === true).map((f) => [f, true])) as Scopes;
/** docs/29 s3.6 step 6: while `friendsVisit` is off, `receiveStickers` and `publishPlans` cannot be selected. */
const scopesConsistent = (f: LooseScopes): boolean => f.friendsVisit === true || (f.receiveStickers !== true && f.publishPlans !== true);

const wireRecord = (doc: ConsentDoc) => ({ state: doc.state, features: allScopes(doc.features), policyVersion: doc.policyVersion, method: doc.method, at: doc.at });

/**
 * Consent request (docs/29 s3.6 steps 5-6; ADR 0010 item 4). Who gives consent is decided ON THE SERVER by age band + country threshold
 * (`consentModeFor`): under 13 always verifiable parental consent (VPC) -> `pending_verification` + provider session,
 * `granted` arrives only via the webhook; an adult (and a 13-17 past the threshold) gives their own consent on a single screen -> `granted` directly.
 * If a new scope is requested on top of granted consent: a new VPC session for a profile that needs parental consent (existing scopes are not cut off),
 * added directly for a self-consent profile.
 */
export async function consentRequest(env: Env, caller: Caller, raw: unknown): Promise<Res<ConsentRequestResponse>> {
  const { db, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ConsentRequestRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  if (parsed.data.playerId !== me.value.id) return fail("not_owner");
  const input = parsed.data;
  const requested = onlyTrue(input.features);
  const path = paths.consent(caller.uid, me.value.id);
  const cur = await db.get<ConsentDoc>(path);
  // Consistency is checked together with the granted scopes (an upgrade may send only the new scope).
  if (!scopesConsistent({ ...(cur?.state === "granted" ? cur.features : {}), ...requested })) return fail("bad_scopes");
  const acc = await db.get<AccountDoc>(paths.account(caller.uid));
  const policyVersion = cur?.policyVersion && cur.policyVersion !== "0" ? cur.policyVersion : (acc?.policyVersion ?? "0");
  const band = bandOf(env, me.value);
  const mode = consentModeFor(band, me.value.country);
  const now = clock.nowMs();

  if (mode === "self") {
    // The person's own consent: single screen, scopes. Existing scopes are kept, the requested ones are added.
    const features = allScopes({ ...(cur?.state === "granted" ? cur.features : {}), ...requested });
    const approved = allScopes({ ...(cur?.approved ?? {}), ...features });
    if (!scopesConsistent(features)) return fail("bad_scopes");
    await db.set(path, { state: "granted", features, approved, policyVersion, method: band === "adult" ? "self_adult" : "self_teen", at: now } satisfies ConsentDoc);
    return ok({ state: "granted" });
  }

  const verified = cur?.state === "granted" ? (cur.approved ?? cur.features) : {};
  const extra = Object.fromEntries(Object.keys(requested).filter((f) => verified[f as ConsentFeature] !== true).map((f) => [f, true])) as Scopes;
  if (cur?.state === "granted" && Object.keys(extra).length === 0) return ok({ state: "granted" });

  // If the same pending session exists, it is reused (a retry does not open a new session).
  if (cur?.vpcSessionId !== undefined && (cur.vpcExpiresAt ?? 0) > now && (cur.state === "pending_verification" || cur.state === "granted")) {
    return ok({ state: cur.state, session: { id: cur.vpcSessionId, expiresAt: cur.vpcExpiresAt ?? now, url: cur.vpcUrl ?? null } });
  }
  let session;
  try {
    session = await env.vpc.start({ uid: caller.uid, playerId: me.value.id, features: cur?.state === "granted" ? extra : requested, policyVersion, ...(input.parentContact ? { parentContact: input.parentContact } : {}) });
  } catch (e) {
    if (e instanceof VpcUnavailableError) return fail("vpc_unavailable", e.reason);
    throw e;
  }
  // The parent email (`parentContact`) is never written anywhere; it went only to the provider.
  const pending = { vpcSessionId: session.id, vpcExpiresAt: session.expiresAt, vpcUrl: session.url, requested: cur?.state === "granted" ? extra : requested };
  if (cur?.state === "granted") {
    await db.set(path, { ...cur, ...pending, at: now } satisfies ConsentDoc);
    return ok({ state: "granted", session: { id: session.id, expiresAt: session.expiresAt, url: session.url } });
  }
  const doc: ConsentDoc = { state: "pending_verification", features: {}, policyVersion, method: String(input.method ?? session.method).slice(0, 32), at: now, ...pending };
  await db.set(path, doc);
  return ok({ state: "pending_verification", session: { id: session.id, expiresAt: session.expiresAt, url: session.url } });
}

/**
 * Toggle permission scopes (parent area; docs/33 s4 `features`). Turning off is always allowed. Turning on BEYOND the verified scope:
 * `scope_not_verified` on a profile that needs parental consent (new `consentRequest` + verification); allowed on a self-consent profile.
 * When `friendsVisit` is turned off, visibility becomes `private` (the rules already require this).
 */
export async function consentScopes(env: Env, caller: Caller, raw: unknown): Promise<Res<ConsentScopesResponse>> {
  const { db, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ConsentScopesRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  if (parsed.data.playerId !== me.value.id) return fail("not_owner");
  const wanted = parsed.data.features;
  const path = paths.consent(caller.uid, me.value.id);
  const cur = await db.get<ConsentDoc>(path);
  if (cur?.state !== "granted") return fail("consent_required");
  if (!scopesConsistent(wanted)) return fail("bad_scopes");
  const mode = consentModeFor(bandOf(env, me.value), me.value.country);
  const approved = allScopes(cur.approved ?? cur.features);
  for (const f of CONSENT_FEATURES) {
    if (wanted[f] && !approved[f]) {
      if (mode === "parent") return fail("scope_not_verified");
      approved[f] = true;
    }
  }
  const next: ConsentDoc = { ...cur, features: allScopes(wanted), approved, at: clock.nowMs() };
  await db.set(path, next);
  if (cur.features.friendsVisit === true && !wanted.friendsVisit) {
    await db.update(paths.player(me.value.id), { visibility: "private" });
    const isl = await db.get<IslandMetaDoc>(paths.island(me.value.id));
    if (isl) await db.update(paths.island(me.value.id), { visibility: "private" });
  }
  return ok(wireRecord(next));
}

/**
 * Delete account (docs/33 s3.12): all profiles are deleted with a 30-day undo window; they are invisible to others during the window.
 * If a deletion is already pending, THE SAME request is returned (the window is not extended, no second document is created). Parent gate + confirmation screen are on the client.
 */
export async function accountDelete(env: Env, caller: Caller, raw: unknown): Promise<Res<AccountDeleteResponse>> {
  const { db, clock } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  const parsed = AccountDeleteRequest.safeParse(raw);
  if (!parsed.success) return fail(isRequestId((raw as { requestId?: unknown } | null)?.requestId) ? "bad_request" : "bad_request_id");
  const input = parsed.data;
  const acc = await db.get<AccountDoc>(paths.account(caller.uid));
  if (!acc) return fail("no_account");
  if (acc.deletion.state === "requested" && acc.deletion.requestId) {
    const pending = await db.get<DeletionRequestDoc>(`deletionRequests/${acc.deletion.requestId}`);
    if (pending?.state === "requested" && pending.executeAfter !== undefined) return ok({ requestId: acc.deletion.requestId, executeAfter: pending.executeAfter });
  }
  const req: DeletionRequestDoc = { uid: caller.uid, scope: "account", playerId: null, immediate: false, state: "requested", createdAt: clock.nowMs() };
  await db.set(`deletionRequests/${input.requestId}`, req);
  const r = await onDeletionRequested(env, input.requestId);
  return r.ok ? ok({ requestId: input.requestId, executeAfter: r.value.executeAfter }) : r;
}

/**
 * Conflict resolution (docs/40 s3.5): `server` -> the remote branch stays, the uploaded local branch is kept in `conflict/` for 30 days;
 * `local` -> the uploaded local branch becomes the head, the old `current` moves to `conflict/` (no branch is deleted).
 * Vectors merge element-wise. The payload format is shared with `@minik/schema` sync-wire.
 */
export async function syncResolve(env: Env, caller: Caller, raw: unknown): Promise<Res<SyncResolveResponse>> {
  const { db, blobs, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = SyncResolveRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const pid = me.value.id;
  if (!(await hasConsent(env.deps, caller.uid, pid, "cloudSave"))) return fail("consent_required");
  return idempotent(env.deps, caller.uid, input.requestId, async () => {
    const cpath = storagePaths.conflict(pid, input.deviceId, input.seq);
    const meta = await db.get<SaveMetaDoc>(paths.saveMeta(pid));
    const dev = await db.get<DeviceDoc>(paths.device(pid, input.deviceId));
    if (!meta || !dev || dev.syncState !== "conflict") return fail("no_conflict");
    if (input.choice === "server") {
      await db.update(paths.device(pid, input.deviceId), { syncState: "ok", lastAckSeq: input.seq });
      return ok({ seq: meta.seq });
    }
    const bytes = await blobs.get(cpath);
    if (!bytes) return fail("conflict_expired");
    const own = metaOfStoredSave(env, bytes, input.deviceId, clock.nowMs());
    if (!own) return fail("conflict_invalid");
    const old = await blobs.get(storagePaths.current(pid));
    if (old) await blobs.put(storagePaths.conflict(pid, meta.deviceId, meta.seq), old, "application/x-minik-island");
    await blobs.put(storagePaths.current(pid), bytes, "application/x-minik-island");
    await blobs.delete(cpath);
    const next: SaveMetaDoc = { ...own, seq: input.seq, vv: mergeVv(meta.vv, own.vv), storagePath: storagePaths.current(pid), updatedAt: clock.nowMs(), history: meta.history };
    await db.set(paths.saveMeta(pid), next);
    await db.update(paths.device(pid, input.deviceId), { syncState: "ok", lastAckSeq: input.seq });
    return ok({ seq: input.seq });
  });
}

const HISTORY_ID = /^history\/(\d+)$/;
const CONFLICT_ID = /^conflict\/([0-9a-f-]{36})-(\d+)$/;

/** Backups = `history/` (last 3) + `conflict/` (unchosen branches, 30 days); each one's metadata is produced from the file (docs/40 s3.3 `CloudBackup`). */
export async function backupList(env: Env, caller: Caller): Promise<Res<BackupListResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  // If cloud backup consent was withdrawn (online stopped), the backup list/restore closes too (C-05).
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "cloudSave"))) return fail("consent_required");
  const { blobs, db, clock } = env.deps;
  const pid = me.value.id;
  const meta = await db.get<SaveMetaDoc>(paths.saveMeta(pid));
  const items: BackupListResponse["items"] = [];
  const add = async (id: string, path: string, deviceId: string): Promise<void> => {
    const bytes = await blobs.get(path);
    const m = bytes ? metaOfStoredSave(env, bytes, deviceId, clock.nowMs()) : null;
    if (m) items.push({ id, meta: m });
  };
  for (const h of meta?.history ?? []) await add(`history/${h.seq}`, h.storagePath, h.deviceId);
  for (const f of await blobs.list(`saves/${pid}/conflict/`)) {
    const m = /\/conflict\/([0-9a-f-]{36})-(\d+)\.minik$/.exec(f.path);
    if (m) await add(`conflict/${m[1]}-${m[2]}`, f.path, m[1]!);
  }
  return ok({ items });
}

/**
 * Backup restore: the server DOES NOT MODIFY files, it only returns the download path. The client downloads the file, runs it through the same
 * validator, takes a local backup and pushes it as the new head; this way `vv` increases monotonically (docs/40 s6 invariants).
 */
export async function backupRestore(env: Env, caller: Caller, raw: unknown): Promise<Res<BackupRestoreResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = BackupRestoreRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const { db, blobs } = env.deps;
  const pid = me.value.id;
  if (!(await hasConsent(env.deps, caller.uid, pid, "cloudSave"))) return fail("consent_required");
  let path: string | undefined;
  const h = HISTORY_ID.exec(parsed.data.id);
  const c = CONFLICT_ID.exec(parsed.data.id);
  if (h) path = (await db.get<SaveMetaDoc>(paths.saveMeta(pid)))?.history.find((e) => e.seq === Number(h[1]))?.storagePath;
  else if (c) path = storagePaths.conflict(pid, c[1]!, Number(c[2]));
  if (!path || !(await blobs.get(path))) return fail("not_found");
  return ok({ path });
}

export async function friendBlock(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const parsed = FriendBlockRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  return friendRemove(env, caller, { friendId: parsed.data.friendId, block: true });
}

export async function visitRecord(env: Env, caller: Caller, raw: unknown): Promise<Res<EmptyResponse>> {
  const { db, clock, ids } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  const parsed = VisitRecordRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  // A retry does not write a second visit document.
  return idempotent<EmptyResponse>(env.deps, caller.uid, input.requestId, async () => {
    const id = ids.random(10);
    await db.set(`visits/${id}`, { visitorId: me.value.id, hostId: input.hostId, snapshotVer: input.snapshotVer, at: clock.nowMs() } satisfies VisitDoc);
    const r = await onVisitCreated(env, id);
    return r === "kept" ? ok({}) : fail("not_friend");
  });
}

/** `sticker`: `STICKER_IDS` order (client contract). The reaction is written both to `reactions` and to the owner's `inbox`. The client CANNOT write to `reactions` DIRECTLY (rules closed): this callable is the only path. */
export async function stickerLeave(env: Env, caller: Caller, raw: unknown): Promise<Res<StickerLeaveResponse>> {
  const { db, clock, ids } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = StickerLeaveRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const stickerId = STICKER_IDS[input.sticker];
  if (stickerId === undefined) return fail("bad_sticker");
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  // A retry does not send a second sticker and does not spend the daily quota again.
  return idempotent<StickerLeaveResponse>(env.deps, caller.uid, input.requestId, async () => {
    const id = ids.random(10);
    const doc: ReactionDoc = { fromPlayerId: me.value.id, toPlayerId: input.hostId, stickerId, cell: input.cell, ...(input.targetUid !== undefined ? { targetUid: input.targetUid } : {}), state: "new", createdAt: clock.nowMs(), viaCallable: true };
    await db.set(`reactions/${id}`, doc);
    if ((await onReactionCreated(env, id, { fromCallable: true })) !== "kept") return fail("rejected");
    await db.set(`players/${input.hostId}/inbox/${id}`, { reactionId: id, fromPlayerId: me.value.id, sticker: input.sticker, cell: input.cell, state: "new", at: clock.nowMs() });
    return ok({ id });
  });
}

export async function stickerDismiss(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const { db } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = StickerDismissRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const r = await db.get<ReactionDoc>(`reactions/${input.reactionId}`);
  if (!r || r.toPlayerId !== me.value.id) return fail("not_found");
  await db.delete(`reactions/${input.reactionId}`);
  await db.delete(`players/${me.value.id}/inbox/${input.reactionId}`);
  return ok(undefined);
}

/** Same as the visibility rule in the rules: no `public` for children, consent required. */
export async function visibilitySet(env: Env, caller: Caller, input: { visibility: string }): Promise<Res<{ visibility: Visibility }>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const v = input.visibility as Visibility;
  if (!(VISIBILITIES as readonly string[]).includes(v)) return fail("bad_visibility");
  if (v !== "private" && !(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  const p: PlayerDoc = me.value;
  if (v === "public" && !(bandOf(env, p) === "adult" && p.flags["adultVerified"] === true)) return fail("public_not_allowed");
  await env.deps.db.update(paths.player(me.value.id), { visibility: v });
  return ok({ visibility: v });
}

/**
 * Server name filter (same code as core + extended list). No identity needed, App Check required. Single wire contract:
 * `ModerationCheckRequest` -> `ModerationCheckResponse` (`@minik/schema`, docs/33 s3.4): `approved` | `rejected` + category.
 */
export function moderationCheck(env: Env, caller: Caller, raw: unknown): Res<ModerationCheckResponse> {
  if (!caller.appCheck) return fail("app_check_required");
  const parsed = ModerationCheckRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const v = checkNameServer(parsed.data.text, env.content, env.extraLists);
  return ok(v.ok ? { status: "approved", category: null } : { status: "rejected", category: (v.category ?? v.code).slice(0, 32) });
}

export async function report(env: Env, caller: Caller, raw: unknown): Promise<Res<ReportResponse>> {
  const { db, clock, ids } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ReportRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  // A retry does not create a second report document.
  return idempotent<ReportResponse>(env.deps, caller.uid, input.requestId, async () => {
    const id = ids.random(10);
    const doc: ReportDoc = { reporterPid: me.value.id, targetType: input.targetType, targetId: input.targetId, category: input.category, ...(input.note !== undefined ? { note: input.note } : {}), createdAt: clock.nowMs() };
    await db.set(`reports/${id}`, doc);
    await onReportCreated(env, id);
    const kept = await db.get(`reports/${id}`);
    return kept ? ok({ id }) : fail("bad_request");
  });
}

const EVENT_NAME = /^[a-z0-9_.]{1,48}$/;

/** Analytics upload (off by default; docs/43 s3.9): only events with numeric/short ID fields, 200 events, 64 KB. */
export async function analyticsIngest(env: Env, caller: Caller, input: { events: unknown }): Promise<Res<{ accepted: number }>> {
  const { blobs, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  // No data is processed without consent (C-02): the client sends under the same condition (`FirstPartyAnalytics.uploadAllowed`).
  if ((await env.deps.db.get<ConsentDoc>(paths.consent(caller.uid, me.value.id)))?.state !== "granted") return fail("consent_required");
  if (!Array.isArray(input.events) || input.events.length > 200) return fail("bad_request");
  const rl = await rateLimit(env.deps, "analytics", me.value.id);
  if (!rl.ok) return rl;
  const clean: unknown[] = [];
  for (const e of input.events) {
    if (e === null || typeof e !== "object") continue;
    const o = e as { name?: unknown; props?: unknown };
    if (typeof o.name !== "string" || !EVENT_NAME.test(o.name)) continue;
    const props: Record<string, number | boolean | string> = {};
    for (const [k, v] of Object.entries((o.props ?? {}) as Record<string, unknown>)) {
      if (!EVENT_NAME.test(k)) continue;
      if (typeof v === "number" && Number.isFinite(v)) props[k] = v;
      else if (typeof v === "boolean") props[k] = v;
      else if (typeof v === "string" && /^[a-z0-9_.]{1,32}$/.test(v)) props[k] = v; // no free text
    }
    clean.push({ name: o.name, props });
  }
  const body = new TextEncoder().encode(JSON.stringify(clean));
  if (body.length > 64 * 1024) return fail("too_large");
  // The player ID is not in the file name: anonymous bucket only.
  if (clean.length > 0) await blobs.put(`analytics/${clock.nowMs()}-${toHex(sha256(body)).slice(0, 12)}.json`, body, "application/json");
  return ok({ accepted: clean.length });
}
