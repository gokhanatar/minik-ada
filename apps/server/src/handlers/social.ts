import { sha256, toHex } from "@minik/core";
import {
  BlockRemoveRequest,
  consentModeFor,
  EmptyRequest,
  FriendRemoveRequest,
  FriendResolveRequest,
  PairingConfirmRequest,
  PairingCreateRequest,
  PairingRedeemRequest,
  ParentCodeCreateRequest,
  ParentCodeRedeemRequest,
  type BlockListResponse,
  type FriendListResponse,
  type FriendRequestListResponse,
  type FriendResolveResponse,
  type PairingConfirmResponse,
  type PairingCreateResponse,
  type PairingMark,
  type PairingRedeemResponse,
  type ParentCodeCreateResponse,
  type ParentCodeRedeemResponse,
} from "@minik/schema";
import { LIMITS, PAIRING, STICKER_IDS, type AgeBand } from "../config";
import { fail, ok, toMs, type Caller, type Deps, type Res } from "../ports";
import type { ConsentDoc, FriendDoc, FriendRequestDoc, ParentCodeDoc, PairingDoc, PlayerDoc, ProfileCard, ReactionDoc, VisitDoc } from "../types";
import { bandOf, hasConsent, idempotent, paths, rateLimit, requireProfile, type Env } from "./common";

const enc = new TextEncoder();
export const hashToken = (t: string): string => toHex(sha256(enc.encode(t)));

/** 31-letter alphabet with confusable characters removed (docs/29 s3.8 path B). */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function formatParentCode(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < PAIRING.parentCodeLength; i++) s += CODE_ALPHABET[bytes[i % bytes.length]! % CODE_ALPHABET.length];
  return s;
}

const hexBytes = (hex: string): Uint8Array => new Uint8Array(hex.match(/../g)!.map((h) => parseInt(h, 16)));
const requestPath = (id: string) => `friendRequests/${id}`;
const pairingPath = (id: string) => `pairings/${id}`;
const parentCodePath = (hash: string) => `parentCodes/${hash}`;

/**
 * Wire format: only documented fields go out (fields added to the document later do not leak). An adult's free-text nickname
 * (`nickText`) is NEVER sent to an under-13 viewer (ADR 0010: no free text on a child's surface).
 */
const cardOf = (c: ProfileCard, viewer: AgeBand): ProfileCard => ({
  nick: { adjId: c.nick.adjId, nounId: c.nick.nounId },
  emblem: [c.emblem[0], c.emblem[1], c.emblem[2]],
  snapshotVer: c.snapshotVer,
  thumbPath: c.thumbPath,
  ...(c.nickText && viewer !== "under_13" ? { nickText: c.nickText } : {}),
});

async function friendCap(env: Env, pid: string, p: PlayerDoc): Promise<Res<void>> {
  const deps = env.deps;
  const cap = bandOf(env, p) === "adult" ? LIMITS.friendCapAdult : LIMITS.friendCapChild;
  const friends = await deps.db.query(`players/${pid}/friends`, [{ field: "status", op: "in", value: ["active", "pending_parent"] }], cap + 1);
  if (friends.length >= cap) return fail("friend_cap");
  const pending = await deps.db.query<FriendRequestDoc>("friendRequests", [{ field: "fromPlayerId", op: "==", value: pid }, { field: "state", op: "==", value: "pending_parent" }], LIMITS.pendingRequestCap + 1);
  if (pending.length >= LIMITS.pendingRequestCap) return fail("pending_cap");
  return ok(undefined);
}

export async function blocked(deps: Deps, a: string, b: string): Promise<boolean> {
  return !!(await deps.db.get(paths.block(a, b))) || !!(await deps.db.get(paths.block(b, a)));
}

async function eligible(env: Env, caller: Caller): Promise<Res<PlayerDoc & { id: string }>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  return me;
}

/** Path A step 1: side-by-side QR. The token is valid for 120 s and single-use; the raw token is not stored. */
export async function pairingCreate(env: Env, caller: Caller, raw: unknown): Promise<Res<PairingCreateResponse>> {
  const { db, clock, ids } = env.deps;
  const me = await eligible(env, caller);
  if (!me.ok) return me;
  const parsed = PairingCreateRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  // The same `requestId` a second time: the first token is returned (a retry does not create a new document or spend quota).
  return idempotent<PairingCreateResponse>(env.deps, caller.uid, parsed.data.requestId, async () => {
    const rl = await rateLimit(env.deps, "pairingCreate", me.value.id);
    if (!rl.ok) return rl;
    const token = ids.random(16);
    const pairingId = ids.random(8);
    const markBytes = hexBytes(ids.random(3));
    const mark: PairingMark = [markBytes[0]! % 12, markBytes[1]! % 12, markBytes[2]! % 12];
    const doc: PairingDoc = {
      hostPlayerId: me.value.id,
      tokenHash: hashToken(token),
      mark,
      guestPlayerId: null,
      state: "open",
      expiresAt: clock.nowMs() + PAIRING.tokenTtlMs,
    };
    await db.set(pairingPath(pairingId), doc);
    return ok({ pairingId, token, expiresAt: doc.expiresAt });
  });
}

/** Steps 2-3: the scanning device; returns the host's card + a 3-pictogram matching marker. */
export async function pairingRedeem(env: Env, caller: Caller, raw: unknown): Promise<Res<PairingRedeemResponse>> {
  const { db, clock } = env.deps;
  const me = await eligible(env, caller);
  if (!me.ok) return me;
  const parsed = PairingRedeemRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const viewer = bandOf(env, me.value);
  // If the response is lost, a retry gets the same result, not `pairing_invalid`.
  return idempotent<PairingRedeemResponse>(env.deps, caller.uid, input.requestId, () =>
    db.runTransaction<Res<PairingRedeemResponse>>(async (tx) => {
      const p = await tx.get<PairingDoc>(pairingPath(input.pairingId));
      if (!p || p.state !== "open") return fail("pairing_invalid");
      if (clock.nowMs() > p.expiresAt) return fail("pairing_expired");
      if (p.tokenHash !== hashToken(input.token)) return fail("pairing_invalid");
      if (p.hostPlayerId === me.value.id) return fail("self_pairing");
      if (await blocked(env.deps, p.hostPlayerId, me.value.id)) return fail("pairing_invalid");
      const card = await tx.get<ProfileCard>(paths.profile(p.hostPlayerId));
      if (!card) return fail("pairing_invalid");
      tx.update(pairingPath(input.pairingId), { guestPlayerId: me.value.id, state: "redeemed" });
      return ok({ host: cardOf(card, viewer), mark: p.mark });
    }),
  );
}

/** Step 4: the host picks the marker shown on the other screen. If correct, a `pending_parent` request is opened for both sides. */
export async function pairingConfirm(env: Env, caller: Caller, raw: unknown): Promise<Res<PairingConfirmResponse>> {
  const { db, clock, ids } = env.deps;
  const me = await eligible(env, caller);
  if (!me.ok) return me;
  const parsed = PairingConfirmRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  // A retry does not open a second `friendRequests` document (same `requestId` -> same request).
  return idempotent<PairingConfirmResponse>(env.deps, caller.uid, input.requestId, async () => {
    const p = await db.get<PairingDoc>(pairingPath(input.pairingId));
    if (!p || p.state !== "redeemed" || p.hostPlayerId !== me.value.id || !p.guestPlayerId) return fail("pairing_invalid");
    if (clock.nowMs() > p.expiresAt) return fail("pairing_expired");
    if (input.mark.some((m, i) => m !== p.mark[i])) return fail("mark_mismatch");
    const guest = await db.get<PlayerDoc>(paths.player(p.guestPlayerId));
    if (!guest) return fail("pairing_invalid");
    for (const [pid, pd] of [[me.value.id, me.value as PlayerDoc], [p.guestPlayerId, guest]] as const) {
      const cap = await friendCap(env, pid, pd);
      if (!cap.ok) return cap;
    }
    const requestId = ids.random(10);
    const req: FriendRequestDoc = { fromPlayerId: p.guestPlayerId, toPlayerId: me.value.id, via: "qr", state: "pending_parent", parentOk: { from: false, to: false }, createdAt: clock.nowMs(), expiresAt: clock.nowMs() + PAIRING.requestTtlMs };
    await db.set(requestPath(requestId), req);
    await db.update(pairingPath(input.pairingId), { state: "confirmed" });
    return ok({ requestId, fromPlayerId: p.guestPlayerId });
  });
}

/** Path B: parent code. Generated only in the parent area (client gate); 48 hours, single-use. */
export async function parentCodeCreate(env: Env, caller: Caller, raw: unknown): Promise<Res<ParentCodeCreateResponse>> {
  const { db, clock, ids } = env.deps;
  const me = await eligible(env, caller);
  if (!me.ok) return me;
  const parsed = ParentCodeCreateRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  return idempotent<ParentCodeCreateResponse>(env.deps, caller.uid, parsed.data.requestId, async () => {
    const rl = await rateLimit(env.deps, "pairingCreate", me.value.id);
    if (!rl.ok) return rl;
    const code = formatParentCode(hexBytes(ids.random(PAIRING.parentCodeLength)));
    const doc: ParentCodeDoc = { playerId: me.value.id, expiresAt: clock.nowMs() + PAIRING.parentCodeTtlMs, used: false };
    await db.set(parentCodePath(hashToken(code)), doc);
    return ok({ code, expiresAt: doc.expiresAt });
  });
}

export async function parentCodeRedeem(env: Env, caller: Caller, raw: unknown): Promise<Res<ParentCodeRedeemResponse>> {
  const { db, clock, ids } = env.deps;
  const me = await eligible(env, caller);
  if (!me.ok) return me;
  const parsed = ParentCodeRedeemRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const viewer = bandOf(env, me.value);
  // Retry: if the code was consumed on the first attempt, the second attempt gets the same result, not `code_invalid`.
  return idempotent<ParentCodeRedeemResponse>(env.deps, caller.uid, input.requestId, async () => {
    // Failed attempt limit: 5 per hour (wrong codes count too).
    const rl = await rateLimit(env.deps, "parentCodeAttempt", me.value.id);
    if (!rl.ok) return rl;
    const hash = hashToken(input.code.trim().toUpperCase());
    const doc = await db.get<ParentCodeDoc>(parentCodePath(hash));
    if (!doc || doc.used || clock.nowMs() > doc.expiresAt) return fail("code_invalid");
    if (doc.playerId === me.value.id || (await blocked(env.deps, doc.playerId, me.value.id))) return fail("code_invalid");
    const host = await db.get<PlayerDoc>(paths.player(doc.playerId));
    const card = await db.get<ProfileCard>(paths.profile(doc.playerId));
    if (!host || !card) return fail("code_invalid");
    for (const [pid, pd] of [[me.value.id, me.value as PlayerDoc], [doc.playerId, host]] as const) {
      const cap = await friendCap(env, pid, pd);
      if (!cap.ok) return cap;
    }
    const requestId = ids.random(10);
    const req: FriendRequestDoc = { fromPlayerId: me.value.id, toPlayerId: doc.playerId, via: "code", state: "pending_parent", parentOk: { from: false, to: false }, createdAt: clock.nowMs(), expiresAt: clock.nowMs() + PAIRING.requestTtlMs };
    await db.set(requestPath(requestId), req);
    await db.update(parentCodePath(hash), { used: true });
    return ok({ requestId, host: cardOf(card, viewer) });
  });
}

type Side = "from" | "to";

/** Who approves this profile's friendships: a verified parent for under-13 (and 13-17 below the threshold); everyone else themselves (B2 `consentModeFor`). */
const needsParent = (env: Env, p: PlayerDoc): boolean => consentModeFor(bandOf(env, p), p.country) === "parent";

/** Not on the wire: a person's OWN consent (`self_*`) does not count as valid parental consent on a profile that requires a parent. */
const parentVerified = (c: ConsentDoc | undefined): boolean => c?.state === "granted" && c.features.friendsVisit === true && !String(c.method).startsWith("self_");

/**
 * Parental approval/rejection (behind the parent gate on the client). EACH friendship is approved individually (docs/29 s3.8, ADR 0010):
 *  - The approver cannot approve WITHOUT `friendsVisit` consent on their own side's profile (`consent_required`).
 *  - For a side that requires parental consent (under 13; 13-17 below the threshold), the approval must rest on a verified parental consent record
 *    (`parent_approval_required`); this rule does not change whatever the other side's band is (adults included).
 *  - If both sides approve, `Friend` is `active` on both sides; activation re-checks all conditions at that moment.
 * Rejection is silent: nothing is sent to the other side, the request is cleaned up after 14 days. Rejection is always allowed.
 */
export async function friendResolve(env: Env, caller: Caller, raw: unknown): Promise<Res<FriendResolveResponse>> {
  const { db, clock } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  const parsed = FriendResolveRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  return db.runTransaction<Res<FriendResolveResponse>>(async (tx) => {
    const r = await tx.get<FriendRequestDoc>(requestPath(input.requestId));
    if (!r || r.state !== "pending_parent") return fail("request_invalid");
    if (clock.nowMs() > r.expiresAt) {
      tx.update(requestPath(input.requestId), { state: "expired" });
      return ok({ state: "expired" });
    }
    const from = await tx.get<PlayerDoc>(paths.player(r.fromPlayerId));
    const to = await tx.get<PlayerDoc>(paths.player(r.toPlayerId));
    if (!from || !to) return fail("request_invalid");
    const side: Side | null = from.ownerUid === caller.uid ? "from" : to.ownerUid === caller.uid ? "to" : null;
    if (side === null) return fail("not_party");
    if (!input.approve) {
      tx.update(requestPath(input.requestId), { state: "declined" });
      return ok({ state: "declined" });
    }
    if (from.deleted === true || to.deleted === true) return fail("request_invalid");
    const mine = side === "from" ? from : to;
    const myId = side === "from" ? r.fromPlayerId : r.toPlayerId;
    const myConsent = await tx.get<ConsentDoc>(paths.consent(caller.uid, myId));
    // No friendship operation without consent (C-02); on a side that requires parental consent, the consent must be VPC-verified.
    if (myConsent?.state !== "granted" || myConsent.features.friendsVisit !== true) return fail("consent_required");
    if (needsParent(env, mine) && !parentVerified(myConsent)) return fail("parent_approval_required");
    const parentOk = { ...r.parentOk, [side]: true };
    const approvedBy = { ...(r.approvedBy ?? {}), [side]: caller.uid };
    if (!(parentOk.from && parentOk.to)) {
      tx.update(requestPath(input.requestId), { parentOk, approvedBy });
      return ok({ state: "pending_parent" });
    }
    // Activation: conditions are re-checked at this moment (after the first approval the other side may have withdrawn consent or blocked).
    for (const [sd, pd, pid] of [["from", from, r.fromPlayerId], ["to", to, r.toPlayerId]] as const) {
      const c = sd === side ? myConsent : await tx.get<ConsentDoc>(paths.consent(pd.ownerUid, pid));
      if (c?.state !== "granted" || c.features.friendsVisit !== true) return fail(sd === side ? "consent_required" : "request_invalid");
      if (needsParent(env, pd) && (approvedBy[sd] !== pd.ownerUid || !parentVerified(c))) return fail("parent_approval_required");
    }
    if (await blocked(env.deps, r.fromPlayerId, r.toPlayerId)) return fail("request_invalid");
    const now = clock.nowMs();
    tx.set(paths.friend(r.fromPlayerId, r.toPlayerId), { playerId: r.toPlayerId, addedVia: r.via, status: "active", at: now } satisfies FriendDoc);
    tx.set(paths.friend(r.toPlayerId, r.fromPlayerId), { playerId: r.fromPlayerId, addedVia: r.via, status: "active", at: now } satisfies FriendDoc);
    tx.update(requestPath(input.requestId), { parentOk, approvedBy, state: "active" });
    return ok({ state: "active" });
  });
}

export const cardFor = async (deps: Deps, pid: string, viewer: AgeBand): Promise<ProfileCard | null> => {
  const card = await deps.db.get<ProfileCard & { hidden?: boolean }>(paths.profile(pid));
  return card && card.hidden !== true ? cardOf(card, viewer) : null;
};

/**
 * Parent area: pending friend requests (accept/reject list). The other profile's card comes here (a pending request's
 * card cannot be read under the Security Rules). An adult's free-text nickname is not sent to an under-13 viewer.
 */
export async function friendRequestList(env: Env, caller: Caller, raw: unknown): Promise<Res<FriendRequestListResponse>> {
  const me = await eligible(env, caller);
  if (!me.ok) return me;
  if (!EmptyRequest.safeParse(raw ?? {}).success) return fail("bad_request");
  const { db, clock } = env.deps;
  const pid = me.value.id;
  const viewer = bandOf(env, me.value);
  const [out, inc] = await Promise.all([
    db.query<FriendRequestDoc>("friendRequests", [{ field: "fromPlayerId", op: "==", value: pid }, { field: "state", op: "==", value: "pending_parent" }], 100),
    db.query<FriendRequestDoc>("friendRequests", [{ field: "toPlayerId", op: "==", value: pid }, { field: "state", op: "==", value: "pending_parent" }], 100),
  ]);
  const items: FriendRequestListResponse["items"] = [];
  const mineNeeds = needsParent(env, me.value);
  for (const [side, rows] of [["from", out], ["to", inc]] as const) {
    for (const { id, data: r } of rows) {
      if (clock.nowMs() > r.expiresAt) continue;
      const otherId = side === "from" ? r.toPlayerId : r.fromPlayerId;
      const other = await cardFor(env.deps, otherId, viewer);
      if (!other) continue;
      const theirSide: Side = side === "from" ? "to" : "from";
      items.push({ requestId: id, via: r.via, side, mineApproved: r.parentOk[side], theirApproved: r.parentOk[theirSide], needsParent: mineNeeds, expiresAt: r.expiresAt, other });
    }
  }
  items.sort((a, b) => a.expiresAt - b.expiresAt || (a.requestId < b.requestId ? -1 : 1));
  return ok({ items });
}

/** Parent area: active friends + their cards (for remove/block). */
export async function friendList(env: Env, caller: Caller, raw: unknown): Promise<Res<FriendListResponse>> {
  const me = await eligible(env, caller);
  if (!me.ok) return me;
  if (!EmptyRequest.safeParse(raw ?? {}).success) return fail("bad_request");
  const viewer = bandOf(env, me.value);
  const rows = await env.deps.db.query<FriendDoc>(`players/${me.value.id}/friends`, [{ field: "status", op: "==", value: "active" }], 200);
  const items: FriendListResponse["items"] = [];
  for (const { id, data } of rows) items.push({ friendId: id, addedVia: data.addedVia, at: data.at, card: await cardFor(env.deps, id, viewer) });
  return ok({ items });
}

/** Parent area: blocked profiles. No consent needed (managing blocks is protection). */
export async function blockList(env: Env, caller: Caller, raw: unknown): Promise<Res<BlockListResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  if (!EmptyRequest.safeParse(raw ?? {}).success) return fail("bad_request");
  const viewer = bandOf(env, me.value);
  const rows = await env.deps.db.query<{ at: number }>(`players/${me.value.id}/blocks`, [], 200);
  const items: BlockListResponse["items"] = [];
  for (const { id, data } of rows) items.push({ playerId: id, at: data.at, card: await cardFor(env.deps, id, viewer) });
  return ok({ items });
}

/** Removes a block (only from the parent area, docs/29 s3.8). The friendship does not come back; pairing again becomes possible. */
export async function blockRemove(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = BlockRemoveRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  await env.deps.db.delete(paths.block(me.value.id, parsed.data.playerId));
  return ok(undefined);
}

/** Removing a friend is one-sided and immediate; blocking permanently prevents pairing again (docs/29 s3.8). */
export async function friendRemove(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const { db, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = FriendRemoveRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  await db.delete(paths.friend(me.value.id, input.friendId));
  await db.delete(paths.friend(input.friendId, me.value.id));
  if (input.block) {
    await db.set(paths.block(me.value.id, input.friendId), { at: clock.nowMs() });
    // The blocked profile's stickers are deleted.
    const inbox = await db.query<ReactionDoc>("reactions", [{ field: "toPlayerId", op: "==", value: me.value.id }]);
    for (const r of inbox) if (r.data.fromPlayerId === input.friendId) await db.delete(`reactions/${r.id}`);
  }
  return ok(undefined);
}

const isActiveFriend = async (deps: Deps, owner: string, other: string): Promise<boolean> => (await deps.db.get<FriendDoc>(paths.friend(owner, other)))?.status === "active";

/**
 * Creation trigger for `reactions/{id}`: quota and validity (the rules check the shape, the quota is checked here).
 * The `stickerLeave` callable creates and processes the document itself (`viaCallable`); the trigger skips that document, otherwise
 * the daily quota would be spent twice and the same sticker evaluated a second time.
 */
export async function onReactionCreated(env: Env, reactionId: string, opts: { fromCallable?: boolean } = {}): Promise<"kept" | "removed"> {
  const { db, clock } = env.deps;
  const path = `reactions/${reactionId}`;
  const r = await db.get<ReactionDoc>(path);
  if (!r) return "removed";
  if (r.viaCallable === true && opts.fromCallable !== true) return "kept";
  const drop = async (): Promise<"removed"> => {
    await db.delete(path);
    return "removed";
  };
  if (!(STICKER_IDS as readonly string[]).includes(r.stickerId)) return drop();
  if (!(await isActiveFriend(env.deps, r.toPlayerId, r.fromPlayerId)) || (await blocked(env.deps, r.toPlayerId, r.fromPlayerId))) return drop();
  const host = await db.get<PlayerDoc>(paths.player(r.toPlayerId));
  if (!host || host.deleted === true || !(await hasConsent(env.deps, host.ownerUid, r.toPlayerId, "receiveStickers"))) return drop();
  const rl = await rateLimit(env.deps, "stickerPerHostPerDay", `${r.fromPlayerId}_${r.toPlayerId}`);
  if (!rl.ok) return drop();
  await db.update(path, { createdAtMs: toMs(r.createdAt) || clock.nowMs() });
  // Stickers kept per island: 40; when full the oldest drops (docs/29 s3.10 item 4).
  const inbox = await db.query<ReactionDoc & { createdAtMs?: number }>("reactions", [{ field: "toPlayerId", op: "==", value: r.toPlayerId }, { field: "state", op: "==", value: "new" }]);
  const cap = 40;
  if (inbox.length > cap) {
    const sorted = [...inbox].sort((a, b) => (a.data.createdAtMs ?? 0) - (b.data.createdAtMs ?? 0));
    for (const x of sorted.slice(0, inbox.length - cap)) if (x.id !== reactionId) await db.delete(`reactions/${x.id}`);
  }
  return "kept";
}

/** `visits/{id}` trigger: a record is kept only for an active friend's island; it is not shown to the host. */
export async function onVisitCreated(env: Env, visitId: string): Promise<"kept" | "removed"> {
  const { db, clock } = env.deps;
  const path = `visits/${visitId}`;
  const v = await db.get<VisitDoc>(path);
  if (!v) return "removed";
  if (!(await isActiveFriend(env.deps, v.hostId, v.visitorId)) || !(await db.get(paths.player(v.visitorId)))) {
    await db.delete(path);
    return "removed";
  }
  await db.update(path, { createdAtMs: toMs(v.at) || clock.nowMs() });
  return "kept";
}
