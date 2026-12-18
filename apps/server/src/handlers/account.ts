import { AGE_BANDS, CONSENT_FEATURES, LIMITS, type AgeBand, type ConsentFeature } from "../config";
import { AccountLinkRequest, nickModeFor, type AccountLinkResponse } from "@minik/schema";
import { fail, ok, type Caller, type Res } from "../ports";
import { checkNameServer } from "../pure/moderation";
import type { AccountDoc, ConsentDoc, IslandMetaDoc, PlayerDoc, ProfileCard } from "../types";
import { bandOf, idempotent, paths, type Env } from "./common";

/** Auth `onCreate`: account document. No profile; it arrives via `profileCreate` with parental consent (docs/40 s3.2). */
export async function onUserCreate(env: Env, input: { uid: string; locale?: string; policyVersion?: string }): Promise<void> {
  const { db, clock } = env.deps;
  const path = paths.account(input.uid);
  await db.runTransaction(async (tx) => {
    if (await tx.get(path)) return;
    const doc: AccountDoc = {
      profiles: [],
      locale: input.locale && /^[a-z]{2}(-[A-Z]{2})?$/.test(input.locale) ? input.locale : "tr",
      policyVersion: input.policyVersion ?? "0",
      createdAt: clock.nowMs(),
      deletion: { state: "none", requestId: null },
    };
    tx.set(path, doc);
  });
}

export interface ProfileCreateInput {
  requestId: string;
  /** The local profile's UUID v4 `playerId`: in 1.5 the same identity linked to the account (plan s7.10). */
  playerId: string;
  ageBand: string;
  nick: { adjId: string; nounId: string };
  emblem: [number, number, number];
  country?: string | undefined;
  nickText?: string | undefined;
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

interface WordPicker {
  adjectives?: string[];
  nouns?: string[];
}

/** The nickname is not free text; it is a word picker ID (docs/29 s3.7). */
export function validNick(env: Env, nick: { adjId: string; nounId: string }): boolean {
  const wp = env.content.rule<WordPicker>("word-picker");
  return !!wp && (wp.adjectives ?? []).includes(nick.adjId) && (wp.nouns ?? []).includes(nick.nounId);
}

interface ProfileFields {
  ageBand: string;
  nick: { adjId: string; nounId: string };
  emblem: readonly number[];
  country?: string | undefined;
  nickText?: string | undefined;
}

/**
 * Profile field validation (shared by profileCreate and accountLink). The nickname rule depends on the age band (ADR 0010):
 * under-13 and 13-17 use a closed set (word picker); only adults may give free text, and the text goes through the name filter.
 * In `kids` mode the declared band is ignored (all `under_13`), so free text is never accepted.
 */
function checkProfileFields(env: Env, p: ProfileFields): Res<void> {
  if (!(AGE_BANDS as readonly string[]).includes(p.ageBand)) return fail("bad_age_band");
  if (!validNick(env, p.nick)) return fail("bad_nick");
  if (!Array.isArray(p.emblem) || p.emblem.length !== 3 || !p.emblem.every((n) => Number.isInteger(n) && n >= 0 && n < 4096)) return fail("bad_emblem");
  if (p.country !== undefined && !/^[A-Z]{2}$/.test(p.country)) return fail("bad_country");
  if (p.nickText !== undefined) {
    if (nickModeFor(bandOf(env, { ageBand: p.ageBand as AgeBand })) !== "free") return fail("nick_text_not_allowed");
    const v = checkNameServer(p.nickText, env.content, env.extraLists);
    if (!v.ok) return fail("bad_nick_text", v.code);
  }
  return ok(undefined);
}

/** `players/{playerId}` + profile card + consent document + account list (single transaction). The caller must have done the limit/existence check. */
async function createPlayer(env: Env, uid: string, acc: AccountDoc, pid: string, p: ProfileFields): Promise<void> {
  const { db, clock } = env.deps;
  const now = clock.nowMs();
  const player: PlayerDoc = {
    ownerUid: uid,
    // In `kids` mode everyone is registered as under 13 (server-authoritative; ADR 0010 item 6).
    ageBand: bandOf(env, { ageBand: p.ageBand as AgeBand }),
    createdAt: now,
    trust: "plausible",
    // Choosing `adult` does not open discover/publishing without verification (docs/29 s3.6 step 5): the flag opens as a result of verification.
    flags: { adultVerified: false },
    visibility: "private",
    ...(p.country ? { country: p.country } : {}),
  };
  const card: ProfileCard = { nick: p.nick, emblem: [p.emblem[0]!, p.emblem[1]!, p.emblem[2]!], snapshotVer: 0, thumbPath: null, ...(p.nickText ? { nickText: p.nickText } : {}) };
  const consent: ConsentDoc = { state: "none", features: {}, policyVersion: acc.policyVersion, method: "none", at: now };
  await db.runTransaction(async (tx) => {
    tx.set(paths.player(pid), player);
    tx.set(paths.profile(pid), card);
    tx.set(paths.consent(uid, pid), consent);
    tx.update(paths.account(uid), { profiles: [...acc.profiles, pid] });
  });
}

export async function profileCreate(env: Env, caller: Caller, input: ProfileCreateInput): Promise<Res<{ playerId: string }>> {
  const { db } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  const fields = checkProfileFields(env, input);
  if (!fields.ok) return fields;
  if (!UUID_V4.test(input.playerId)) return fail("bad_player_id");
  return idempotent(env.deps, caller.uid, input.requestId, async () => {
    const acc = await db.get<AccountDoc>(paths.account(caller.uid));
    if (!acc) return fail("no_account");
    if (acc.profiles.length >= LIMITS.profilesPerAccount) return fail("profile_limit");
    const pid = input.playerId;
    if (await db.get(paths.player(pid))) return fail("player_exists");
    await createPlayer(env, caller.uid, acc, pid, input);
    return ok({ playerId: pid });
  });
}

/** UUID v4 format from 32 hex characters (version/variant bits are written). */
function uuidV4(hex: string): string {
  const h = hex.padEnd(32, "0").slice(0, 32);
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Account linking (docs/40 s3.2 step 3): `{playerId, deviceId, saveMeta}` -> `LinkOutcome`.
 * Creates `players/{playerId}` if missing; if it exists with the same `uid`, it is a second device (`hadCloudSave`); if it belongs
 * to another `uid`, it is an identity collision: a new `playerId` is generated (`rekeyed: true`). Creating a new profile requires `profile`
 * (docs/40 was silent on these fields; the server format was taken as authoritative).
 */
export async function accountLink(env: Env, caller: Caller, raw: unknown): Promise<Res<AccountLinkResponse>> {
  const { db, ids } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  const parsed = AccountLinkRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  if (!UUID_V4.test(input.playerId)) return fail("bad_player_id");
  if (input.profile) {
    const f = checkProfileFields(env, input.profile);
    if (!f.ok) return f;
  }
  return idempotent<AccountLinkResponse>(env.deps, caller.uid, input.requestId, async () => {
    const acc = await db.get<AccountDoc>(paths.account(caller.uid));
    if (!acc) return fail("no_account");
    const existing = await db.get<PlayerDoc>(paths.player(input.playerId));
    if (existing && existing.ownerUid === caller.uid && existing.deleted !== true) {
      const save = await db.get(paths.saveMeta(input.playerId));
      return ok({ playerId: input.playerId, rekeyed: false, hadCloudSave: save !== undefined });
    }
    // New profile (no entry) or identity collision (belongs to another account): profile fields are required to create it.
    if (!input.profile) return fail("profile_required");
    if (acc.profiles.length >= LIMITS.profilesPerAccount) return fail("profile_limit");
    const rekeyed = existing !== undefined;
    const pid = rekeyed ? uuidV4(ids.random(16)) : input.playerId;
    await createPlayer(env, caller.uid, acc, pid, input.profile);
    return ok({ playerId: pid, rekeyed, hadCloudSave: false });
  });
}

/** Active profile selection -> custom claims (`pid`, `ab`). The rules read these; the token is revoked when the age band changes. */
export async function profileClaims(env: Env, caller: Caller, playerId: string): Promise<Res<{ pid: string; ab: AgeBand }>> {
  if (!caller.appCheck) return fail("app_check_required");
  const p = await env.deps.db.get<PlayerDoc>(paths.player(playerId));
  if (!p || p.ownerUid !== caller.uid || p.deleted === true) return fail("not_owner");
  return ok({ pid: playerId, ab: bandOf(env, p) });
}

export interface ConsentChange {
  uid: string;
  playerId: string;
  features: Partial<Record<ConsentFeature, boolean | undefined>>;
  method: string;
  policyVersion: string;
  adultVerified?: boolean;
  /** VPC webhook: `denied` -> `none`. If not given, `approved`. */
  outcome?: "approved" | "denied" | undefined;
  /** VPC session; if given, it must match the pending session. */
  sessionId?: string | undefined;
}

/**
 * Verifiable parental consent result (VPC provider webhook; the signature is verified in `functions/index.ts` + `vpc/provider.ts`).
 * If there is a pending session, `sessionId` must equal it (otherwise `session_mismatch`). Only the server writes.
 */
export async function consentGrant(env: Env, c: ConsentChange): Promise<Res<void>> {
  const { db, clock } = env.deps;
  const p = await db.get<PlayerDoc>(paths.player(c.playerId));
  if (!p || p.ownerUid !== c.uid) return fail("not_owner");
  const prev = await db.get<ConsentDoc>(paths.consent(c.uid, c.playerId));
  // If a session ID is given it must be THE SAME as the pending session: a stale event arriving after cancellation cannot restore consent.
  if (c.sessionId !== undefined && prev?.vpcSessionId !== c.sessionId) return fail("session_mismatch");
  // The pending session fields are cleared on every outcome.
  const stripVpc = (d: ConsentDoc): ConsentDoc => {
    const { vpcSessionId: _s, vpcExpiresAt: _e, vpcUrl: _u, requested: _r, ...rest } = d;
    return rest;
  };
  if (c.outcome === "denied") {
    // The parent rejected / verification failed: no new scope opens. Consent already granted (upgrade rejection) stays as is;
    // otherwise the state returns to `none`.
    if (prev?.state === "granted") {
      await db.set(paths.consent(c.uid, c.playerId), stripVpc(prev));
      return ok(undefined);
    }
    await db.set(paths.consent(c.uid, c.playerId), { state: "none", features: {}, policyVersion: c.policyVersion, method: "vpc_denied", at: clock.nowMs() } satisfies ConsentDoc);
    return ok(undefined);
  }
  const incoming: Partial<Record<ConsentFeature, boolean>> = {};
  for (const f of CONSENT_FEATURES) incoming[f] = c.features[f] === true;
  // Upgrade (new scope on top of granted consent): previous scopes are kept, verified ones are added.
  const keep = prev?.state === "granted" ? prev : undefined;
  const features: Partial<Record<ConsentFeature, boolean>> = {};
  const approved: Partial<Record<ConsentFeature, boolean>> = {};
  for (const f of CONSENT_FEATURES) {
    features[f] = incoming[f] === true || keep?.features[f] === true;
    approved[f] = incoming[f] === true || (keep?.approved ?? keep?.features)?.[f] === true;
  }
  const doc: ConsentDoc = { state: "granted", features, approved, policyVersion: c.policyVersion, method: c.method, at: clock.nowMs() };
  await db.set(paths.consent(c.uid, c.playerId), doc);
  if (c.adultVerified === true && p.ageBand === "adult") await db.update(paths.player(c.playerId), { flags: { ...p.flags, adultVerified: true } });
  return ok(undefined);
}

/**
 * ASKS the provider about the pending VPC session (if the webhook is delayed, or for fake verification on the emulator). The result is applied
 * through THE SAME path as the webhook (`consentGrant`); if the provider errors, nothing changes. The provider's "expired" answer is valid only
 * if the session has actually expired (the provider may have lost its memory).
 */
export async function consentReconcile(env: Env, uid: string, playerId: string): Promise<void> {
  const { db, clock } = env.deps;
  const doc = await db.get<ConsentDoc>(paths.consent(uid, playerId));
  if (!doc?.vpcSessionId) return;
  let status;
  try {
    status = await env.vpc.status(doc.vpcSessionId);
  } catch {
    return;
  }
  const base = { uid, playerId, features: doc.requested ?? {}, method: doc.method, policyVersion: doc.policyVersion, sessionId: doc.vpcSessionId };
  if (status === "approved") await consentGrant(env, { ...base, outcome: "approved" });
  else if (status === "denied") await consentGrant(env, { ...base, outcome: "denied" });
  else if (status === "expired" && (doc.vpcExpiresAt ?? 0) <= clock.nowMs()) await consentGrant(env, { ...base, outcome: "denied" });
}

/** Consent revocation: visibility turns off, the snapshot is closed to visitors; the game continues locally (docs/33 s3.3). */
export async function consentRevoke(env: Env, input: { uid: string; playerId: string }): Promise<Res<void>> {
  const { db, clock } = env.deps;
  const p = await db.get<PlayerDoc>(paths.player(input.playerId));
  if (!p || p.ownerUid !== input.uid) return fail("not_owner");
  const prev = await db.get<ConsentDoc>(paths.consent(input.uid, input.playerId));
  await db.set(paths.consent(input.uid, input.playerId), { state: "revoked", features: {}, policyVersion: prev?.policyVersion ?? "0", method: prev?.method ?? "none", at: clock.nowMs() } satisfies ConsentDoc);
  await db.update(paths.player(input.playerId), { visibility: "private" });
  const isl = await db.get<IslandMetaDoc>(paths.island(input.playerId));
  if (isl) await db.update(paths.island(input.playerId), { visibility: "private", status: "hidden" });
  // When consent is withdrawn, pending friend requests silently drop (a side without consent cannot form a friendship; docs/29 s3.12) and
  // this profile's open parent codes become unusable. Existing friendships are not deleted (the local cache is deleted on the client).
  for (const f of ["fromPlayerId", "toPlayerId"] as const) {
    for (const r of await db.query("friendRequests", [{ field: f, op: "==", value: input.playerId }, { field: "state", op: "==", value: "pending_parent" }], 200)) {
      await db.update(`friendRequests/${r.id}`, { state: "declined" });
    }
  }
  for (const c of await db.query("parentCodes", [{ field: "playerId", op: "==", value: input.playerId }, { field: "used", op: "==", value: false }], 200)) {
    await db.update(`parentCodes/${c.id}`, { used: true });
  }
  return ok(undefined);
}
