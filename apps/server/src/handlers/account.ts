import { AGE_BANDS, CONSENT_FEATURES, LIMITS, type AgeBand, type ConsentFeature } from "../config";
import { AccountLinkRequest, type AccountLinkResponse } from "@minik/schema";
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

type ProfileFields = Pick<ProfileCreateInput, "ageBand" | "nick" | "emblem">;

/** Profil alanlari dogrulamasi (profileCreate ve accountLink ortak). */
function checkProfileFields(env: Env, p: ProfileFields): Res<void> {
  if (!(AGE_BANDS as readonly string[]).includes(p.ageBand)) return fail("bad_age_band");
  if (!validNick(env, p.nick)) return fail("bad_nick");
  if (!Array.isArray(p.emblem) || p.emblem.length !== 3 || !p.emblem.every((n) => Number.isInteger(n) && n >= 0 && n < 4096)) return fail("bad_emblem");
  return ok(undefined);
}

/** `players/{playerId}` + profil karti + onay belgesi + hesap listesi (tek islem). Cagiran limit/varlik denetimini yapmis olmali. */
async function createPlayer(env: Env, uid: string, acc: AccountDoc, pid: string, p: ProfileFields): Promise<void> {
  const { db, clock } = env.deps;
  const now = clock.nowMs();
  const player: PlayerDoc = {
    ownerUid: uid,
    ageBand: p.ageBand as AgeBand,
    createdAt: now,
    trust: "plausible",
    // `adult` secimi dogrulanmadan keşif/yayin acmaz (docs/29 s3.6 adim 5): bayrak VPC sonucunda acilir.
    flags: { adultVerified: false },
    visibility: "private",
  };
  const card: ProfileCard = { nick: p.nick, emblem: p.emblem, snapshotVer: 0, thumbPath: null };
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

/** 32 onaltilik karakterden UUID v4 bicimi (surum/varyant bitleri yazilir). */
function uuidV4(hex: string): string {
  const h = hex.padEnd(32, "0").slice(0, 32);
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Hesap baglama (docs/40 s3.2 adim 3): `{playerId, deviceId, saveMeta}` -> `LinkOutcome`.
 * `players/{playerId}` yoksa olusturur; var ve ayni `uid` ise ikinci cihaz (`hadCloudSave`); baska `uid`'ye
 * aitse kimlik cakismasi: yeni `playerId` uretir (`rekeyed: true`). Yeni profil olusturmak icin `profile` gerekir
 * (docs/40 bu alanlar konusunda sessizdi; sunucu bicimi esas alindi).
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
    // Yeni profil (kayit yok) ya da kimlik cakismasi (baska hesaba ait): olusturmak icin profil alanlari gerekir.
    if (!input.profile) return fail("profile_required");
    if (acc.profiles.length >= LIMITS.profilesPerAccount) return fail("profile_limit");
    const rekeyed = existing !== undefined;
    const pid = rekeyed ? uuidV4(ids.random(16)) : input.playerId;
    await createPlayer(env, caller.uid, acc, pid, input.profile);
    return ok({ playerId: pid, rekeyed, hadCloudSave: false });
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
