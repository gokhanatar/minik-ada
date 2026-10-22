import { AGE_BANDS, CONSENT_FEATURES, LIMITS, type AgeBand, type ConsentFeature } from "../config";
import { fail, ok, type Caller, type Res } from "../ports";
import type { AccountDoc, ConsentDoc, IslandMetaDoc, PlayerDoc, ProfileCard } from "../types";
import { idempotent, paths, type Env } from "./common";

/** Auth `onCreate`: hesap belgesi. Profil yok; ebeveyn onayiyla `profileCreate` ile gelir (docs/40 s3.2). */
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
  /** Yerel profilin UUID v4 `playerId`'si: 1.5'te hesaba bagli ayni kimlik (plan s7.10). */
  playerId: string;
  ageBand: string;
  nick: { adjId: string; nounId: string };
  emblem: [number, number, number];
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

interface WordPicker {
  adjectives?: string[];
  nouns?: string[];
}

/** Takma ad serbest metin degil, kelime secici kimligidir (docs/29 s3.7). */
export function validNick(env: Env, nick: { adjId: string; nounId: string }): boolean {
  const wp = env.content.rule<WordPicker>("word-picker");
  return !!wp && (wp.adjectives ?? []).includes(nick.adjId) && (wp.nouns ?? []).includes(nick.nounId);
}

export async function profileCreate(env: Env, caller: Caller, input: ProfileCreateInput): Promise<Res<{ playerId: string }>> {
  const { db, clock } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  if (!(AGE_BANDS as readonly string[]).includes(input.ageBand)) return fail("bad_age_band");
  if (!UUID_V4.test(input.playerId)) return fail("bad_player_id");
  if (!validNick(env, input.nick)) return fail("bad_nick");
  if (!Array.isArray(input.emblem) || input.emblem.length !== 3 || !input.emblem.every((n) => Number.isInteger(n) && n >= 0 && n < 4096)) return fail("bad_emblem");
  return idempotent(env.deps, caller.uid, input.requestId, async () => {
    const acc = await db.get<AccountDoc>(paths.account(caller.uid));
    if (!acc) return fail("no_account");
    if (acc.profiles.length >= LIMITS.profilesPerAccount) return fail("profile_limit");
    const pid = input.playerId;
    if (await db.get(paths.player(pid))) return fail("player_exists");
    const now = clock.nowMs();
    const player: PlayerDoc = {
      ownerUid: caller.uid,
      ageBand: input.ageBand as AgeBand,
      createdAt: now,
      trust: "plausible",
      // `adult` secimi dogrulanmadan keşif/yayin acmaz (docs/29 s3.6 adim 5): bayrak VPC sonucunda acilir.
      flags: { adultVerified: false },
      visibility: "private",
    };
    const card: ProfileCard = { nick: input.nick, emblem: input.emblem, snapshotVer: 0, thumbPath: null };
    const consent: ConsentDoc = { state: "none", features: {}, policyVersion: acc.policyVersion, method: "none", at: now };
    await db.runTransaction(async (tx) => {
      tx.set(paths.player(pid), player);
      tx.set(paths.profile(pid), card);
      tx.set(paths.consent(caller.uid, pid), consent);
      tx.update(paths.account(caller.uid), { profiles: [...acc.profiles, pid] });
    });
    return ok({ playerId: pid });
  });
}

/** Aktif profil secimi -> ozel talepler (`pid`, `ab`). Kurallar bunlari okur; yaş bandi degisince token iptal edilir. */
export async function profileClaims(env: Env, caller: Caller, playerId: string): Promise<Res<{ pid: string; ab: AgeBand }>> {
  if (!caller.appCheck) return fail("app_check_required");
  const p = await env.deps.db.get<PlayerDoc>(paths.player(playerId));
  if (!p || p.ownerUid !== caller.uid || p.deleted === true) return fail("not_owner");
  return ok({ pid: playerId, ab: p.ageBand });
}

export interface ConsentChange {
  uid: string;
  playerId: string;
  features: Partial<Record<ConsentFeature, boolean>>;
  method: string;
  policyVersion: string;
  adultVerified?: boolean;
}

/** Dogrulanabilir ebeveyn onayi sonucu (VPC saglayicisi webhook'u). Yalnizca sunucu yazar. */
export async function consentGrant(env: Env, c: ConsentChange): Promise<Res<void>> {
  const { db, clock } = env.deps;
  const p = await db.get<PlayerDoc>(paths.player(c.playerId));
  if (!p || p.ownerUid !== c.uid) return fail("not_owner");
  const features: Partial<Record<ConsentFeature, boolean>> = {};
  for (const f of CONSENT_FEATURES) features[f] = c.features[f] === true;
  const doc: ConsentDoc = { state: "granted", features, policyVersion: c.policyVersion, method: c.method, at: clock.nowMs() };
  await db.set(paths.consent(c.uid, c.playerId), doc);
  if (c.adultVerified === true && p.ageBand === "adult") await db.update(paths.player(c.playerId), { flags: { ...p.flags, adultVerified: true } });
  return ok(undefined);
}

/** Onay iptali: gorunurluk kapanir, snapshot ziyaretcilere kapanir; oyun yerelde surer (docs/33 s3.3). */
export async function consentRevoke(env: Env, input: { uid: string; playerId: string }): Promise<Res<void>> {
  const { db, clock } = env.deps;
  const p = await db.get<PlayerDoc>(paths.player(input.playerId));
  if (!p || p.ownerUid !== input.uid) return fail("not_owner");
  const prev = await db.get<ConsentDoc>(paths.consent(input.uid, input.playerId));
  await db.set(paths.consent(input.uid, input.playerId), { state: "revoked", features: {}, policyVersion: prev?.policyVersion ?? "0", method: prev?.method ?? "none", at: clock.nowMs() } satisfies ConsentDoc);
  await db.update(paths.player(input.playerId), { visibility: "private" });
  const isl = await db.get<IslandMetaDoc>(paths.island(input.playerId));
  if (isl) await db.update(paths.island(input.playerId), { visibility: "private", status: "hidden" });
  return ok(undefined);
}
