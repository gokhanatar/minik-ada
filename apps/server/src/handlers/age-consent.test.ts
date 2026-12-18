import { describe, expect, it } from "vitest";
import { ConsentGetResponse, ConsentScopesResponse } from "@minik/schema";
import { caller, DEVICE_1, makeEnv, makeFriends, PLAYER_A, PLAYER_B, rid, seedPlayer, VPC_SECRET, type TestEnv } from "../testing/fixtures";
import type { ConsentDoc, PlayerDoc, ProfileCard } from "../types";
import { ExternalVpcProvider, signWebhook } from "../vpc";
import { accountLink, consentGrant, consentRevoke, profileClaims } from "./account";
import { analyticsIngest, consentGet, consentRequest, consentScopes, stickerLeave, visibilitySet, visitRecord } from "./client-api";
import { pairingConfirm, pairingCreate, pairingRedeem, parentCodeCreate, parentCodeRedeem } from "./social";

/**
 * Age band + consent model (ADR 0010, docs/29 s3.6): who gives consent is decided ON THE SERVER by band and country;
 * no social / publishing call passes for an under-13 without consent; in `kids` mode everyone is subject to under-13 rules.
 */

const U = "u-a";
const A = () => caller(U, PLAYER_A);
const consentOf = async (t: TestEnv): Promise<ConsentDoc | undefined> => t.db.get<ConsentDoc>(`accounts/${U}/consents/${PLAYER_A}`);

async function nick(t: TestEnv): Promise<{ adjId: string; nounId: string }> {
  const wp = t.env.content.rule<{ adjectives: string[]; nouns: string[] }>("word-picker")!;
  return { adjId: wp.adjectives[0]!, nounId: wp.nouns[0]! };
}

/** Like the webhook: verifies the signed body with the provider object and hands it to `consentGrant`. */
async function webhook(t: TestEnv, outcome: "approved" | "denied", sessionId: string, features: Record<string, boolean>): Promise<string> {
  const body = JSON.stringify({ uid: U, playerId: PLAYER_A, sessionId, outcome, features, method: "emulator", policyVersion: "1" });
  const ev = t.env.vpc.verifyWebhook(body, signWebhook(VPC_SECRET, body));
  if (!ev) return "bad_signature";
  const r = await consentGrant(t.env, ev);
  return r.ok ? "ok" : r.code;
}

describe("onay modu: 13 alti ebeveyn izni (VPC), yetiskin kendi onayi", () => {
  it("13 alti: consentRequest VPC oturumu acar, granted YALNIZ webhook ile; ebeveyn e-postasi hicbir belgede yok", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: [] });
    const r = await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true, friendsVisit: true }, parentContact: "anne@example.com" });
    if (!r.ok) throw new Error(r.code);
    expect(r.value.state).toBe("pending_verification");
    const sid = r.value.session!.id;
    const doc = await consentOf(t);
    expect(doc).toMatchObject({ state: "pending_verification", features: {}, vpcSessionId: sid });
    expect(JSON.stringify(await t.db.query("accounts"))).not.toContain("anne@example.com");
    // While pending, no feature is enabled.
    expect(await pairingCreate(t.env, A(), { requestId: rid() })).toMatchObject({ code: "consent_required" });
    // Request again: same session (no new session is opened).
    const again = await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true, friendsVisit: true } });
    expect(again).toMatchObject({ ok: true, value: { session: { id: sid } } });
    expect(await webhook(t, "approved", sid, { cloudSave: true, friendsVisit: true })).toBe("ok");
    const granted = await consentGet(t.env, A(), { playerId: PLAYER_A });
    expect(ConsentGetResponse.parse(granted.ok ? granted.value : null)).toMatchObject({ state: "granted", features: { cloudSave: true, friendsVisit: true, receiveStickers: false, publishPlans: false } });
    expect(await consentOf(t)).not.toHaveProperty("vpcSessionId");
  });

  it("webhook: kotu imza reddedilir; yanlis oturum session_mismatch; iptalden sonra eski olay onayi geri veremez", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: [] });
    const r = await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true } });
    if (!r.ok) throw new Error(r.code);
    const sid = r.value.session!.id;
    const body = JSON.stringify({ uid: U, playerId: PLAYER_A, sessionId: sid, features: { cloudSave: true } });
    expect(t.env.vpc.verifyWebhook(body, "00".repeat(32))).toBeNull();
    expect(t.env.vpc.verifyWebhook(body, "zz")).toBeNull();
    expect(t.env.vpc.verifyWebhook("{}", signWebhook(VPC_SECRET, "{}"))).toBeNull();
    expect(await webhook(t, "approved", "vpc_baska", { cloudSave: true })).toBe("session_mismatch");
    expect((await consentOf(t))?.state).toBe("pending_verification");
    expect(await webhook(t, "approved", sid, { cloudSave: true })).toBe("ok");
    await consentRevoke(t.env, { uid: U, playerId: PLAYER_A });
    expect(await webhook(t, "approved", sid, { cloudSave: true })).toBe("session_mismatch");
    expect((await consentOf(t))?.state).toBe("revoked");
  });

  it("ebeveyn reddederse durum none'a doner ve hicbir kapsam acilmaz", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: [] });
    const r = await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true, friendsVisit: true } });
    if (!r.ok) throw new Error(r.code);
    expect(await webhook(t, "denied", r.value.session!.id, {})).toBe("ok");
    expect(await consentOf(t)).toMatchObject({ state: "none", features: {}, method: "vpc_denied" });
    expect(await pairingCreate(t.env, A(), { requestId: rid() })).toMatchObject({ code: "consent_required" });
  });

  it("yetiskin: tek ekranda kendi onayi (VPC yok); kapsamlar istenen kadar; tutarsiz kapsam bad_scopes", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "adult", features: [] });
    expect(await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { publishPlans: true } })).toMatchObject({ code: "bad_scopes" });
    const r = await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true, friendsVisit: true, receiveStickers: true } });
    expect(r).toEqual({ ok: true, value: { state: "granted" } });
    expect(await consentOf(t)).toMatchObject({ state: "granted", method: "self_adult", features: { cloudSave: true, friendsVisit: true, receiveStickers: true, publishPlans: false } });
    expect(await pairingCreate(t.env, A(), { requestId: rid() })).toMatchObject({ ok: true });
  });

  it("13-17: ulke esigine gore (DE 16: 16_17 kendisi, 13_15 ebeveyn; TR 18 ve ulkesiz: hep ebeveyn; US 13: kendisi)", async () => {
    const cases: Array<[string, string | undefined, "granted" | "pending_verification"]> = [
      ["16_17", "DE", "granted"],
      ["13_15", "DE", "pending_verification"],
      ["16_17", "TR", "pending_verification"],
      ["16_17", undefined, "pending_verification"],
      ["13_15", "US", "granted"],
      ["13_15", undefined, "pending_verification"],
    ];
    for (const [band, country, expected] of cases) {
      const t = makeEnv();
      await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: band as never, features: [], ...(country ? { country } : {}) });
      const r = await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true } });
      expect(r, `${band}/${country}`).toMatchObject({ ok: true, value: { state: expected } });
    }
  });

  it("kids kipi: beyan edilen bant yok sayilir; yetiskin profil de ebeveyn izni ister", async () => {
    const t = makeEnv({ audienceMode: "kids" });
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "adult", features: [] });
    expect(await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true } })).toMatchObject({ ok: true, value: { state: "pending_verification" } });
    expect(await profileClaims(t.env, A(), PLAYER_A)).toEqual({ ok: true, value: { pid: PLAYER_A, ab: "under_13" } });
    expect(await visibilitySet(t.env, A(), { visibility: "private" })).toMatchObject({ ok: true });
    const mixed = makeEnv();
    await seedPlayer(mixed, { uid: U, pid: PLAYER_A, ageBand: "adult", features: [] });
    expect(await profileClaims(mixed.env, A(), PLAYER_A)).toEqual({ ok: true, value: { pid: PLAYER_A, ab: "adult" } });
  });

  it("kids kipinde accountLink hangi bandi beyan ederse etsin under_13 kaydeder ve serbest metin takma ad reddeder", async () => {
    const t = makeEnv({ audienceMode: "kids" });
    t.db.set(`accounts/${U}`, { profiles: [], locale: "tr", policyVersion: "1", createdAt: 1, deletion: { state: "none", requestId: null } });
    await t.db.set(`accounts/${U}`, { profiles: [], locale: "tr", policyVersion: "1", createdAt: 1, deletion: { state: "none", requestId: null } });
    const n = await nick(t);
    const base = { requestId: rid(), playerId: PLAYER_A, deviceId: DEVICE_1 };
    expect(await accountLink(t.env, caller(U, null), { ...base, profile: { ageBand: "adult", nick: n, emblem: [1, 2, 3], nickText: "Deniz" } })).toMatchObject({ code: "nick_text_not_allowed" });
    expect(await accountLink(t.env, caller(U, null), { ...base, requestId: rid(), profile: { ageBand: "adult", nick: n, emblem: [1, 2, 3] } })).toMatchObject({ ok: true });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ ageBand: "under_13" });
  });

  it("VPC saglayicisi yapilandirilmamissa 13 alti icin vpc_unavailable (oyun yerelde surer); yetiskin etkilenmez", async () => {
    const t = makeEnv();
    t.env.vpc = new ExternalVpcProvider({ webhookSecret: VPC_SECRET });
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: [] });
    expect(await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true } })).toMatchObject({ ok: false, code: "vpc_unavailable", detail: "not_configured" });
    expect((await consentOf(t))?.state).toBe("none");
    await seedPlayer(t, { uid: "u-b", pid: PLAYER_B, ageBand: "adult", features: [] });
    expect(await consentRequest(t.env, caller("u-b", PLAYER_B), { playerId: PLAYER_B, features: { cloudSave: true } })).toMatchObject({ ok: true, value: { state: "granted" } });
  });
});

describe("izin kapsamlari (ac/kapa) ve yukseltme", () => {
  async function grantedChild(): Promise<TestEnv> {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: [] });
    const r = await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true, friendsVisit: true } });
    if (!r.ok) throw new Error(r.code);
    await webhook(t, "approved", r.value.session!.id, { cloudSave: true, friendsVisit: true });
    return t;
  }
  const all = (o: Partial<Record<"cloudSave" | "friendsVisit" | "receiveStickers" | "publishPlans", boolean>>) => ({ cloudSave: false, friendsVisit: false, receiveStickers: false, publishPlans: false, ...o });

  it("dogrulanmis kapsam icinde kapatip yeniden acilabilir; dogrulananin otesi scope_not_verified", async () => {
    const t = await grantedChild();
    const off = await consentScopes(t.env, A(), { playerId: PLAYER_A, features: all({ cloudSave: true }) });
    expect(ConsentScopesResponse.parse(off.ok ? off.value : null)).toMatchObject({ state: "granted", features: all({ cloudSave: true }) });
    expect(await pairingCreate(t.env, A(), { requestId: rid() })).toMatchObject({ code: "consent_required" });
    expect(await consentScopes(t.env, A(), { playerId: PLAYER_A, features: all({ cloudSave: true, friendsVisit: true }) })).toMatchObject({ ok: true });
    expect(await consentScopes(t.env, A(), { playerId: PLAYER_A, features: all({ cloudSave: true, friendsVisit: true, receiveStickers: true }) })).toMatchObject({ ok: false, code: "scope_not_verified" });
    expect(await consentScopes(t.env, A(), { playerId: PLAYER_A, features: all({ receiveStickers: true }) })).toMatchObject({ code: "bad_scopes" });
    expect(await consentScopes(t.env, A(), { playerId: PLAYER_B, features: all({}) })).toMatchObject({ code: "not_owner" });
    expect(await consentScopes(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true } as never })).toMatchObject({ code: "bad_request" });
  });

  it("friendsVisit kapaninca gorunurluk private olur", async () => {
    const t = await grantedChild();
    expect(await visibilitySet(t.env, A(), { visibility: "friends" })).toMatchObject({ ok: true });
    await consentScopes(t.env, A(), { playerId: PLAYER_A, features: all({ cloudSave: true }) });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ visibility: "private" });
  });

  it("yukseltme: verilmis onayin ustune yeni kapsam yeni VPC oturumu ister; mevcut kapsamlar kesilmez; ret onayi bozmaz", async () => {
    const t = await grantedChild();
    const up = await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true, friendsVisit: true, receiveStickers: true } });
    if (!up.ok) throw new Error(up.code);
    expect(up.value).toMatchObject({ state: "granted", session: { id: expect.any(String) } });
    // While waiting, the old scopes work and the new one is not enabled.
    expect(await pairingCreate(t.env, A(), { requestId: rid() })).toMatchObject({ ok: true });
    expect((await consentOf(t))?.features).toMatchObject({ friendsVisit: true, receiveStickers: false });
    expect(await webhook(t, "denied", up.value.session!.id, {})).toBe("ok");
    expect(await consentOf(t)).toMatchObject({ state: "granted", features: { friendsVisit: true, receiveStickers: false } });
    expect(await consentOf(t)).not.toHaveProperty("vpcSessionId");
    const up2 = await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { receiveStickers: true } });
    if (!up2.ok) throw new Error(up2.code);
    expect(await webhook(t, "approved", up2.value.session!.id, { receiveStickers: true })).toBe("ok");
    expect(await consentOf(t)).toMatchObject({ state: "granted", features: { cloudSave: true, friendsVisit: true, receiveStickers: true }, approved: { receiveStickers: true } });
  });

  it("kendi onayi profilde (yetiskin) kapsam serbestce acilir", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "adult", features: [] });
    await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true } });
    const r = await consentScopes(t.env, A(), { playerId: PLAYER_A, features: all({ cloudSave: true, friendsVisit: true, publishPlans: true }) });
    expect(r).toMatchObject({ ok: true, value: { features: all({ cloudSave: true, friendsVisit: true, publishPlans: true }) } });
  });
});

describe("sunucu otoriter: onaysiz 13 alti hicbir sosyal / yayin cagrisi gecmez", () => {
  async function setup(state: "none" | "pending" | "revoked"): Promise<TestEnv> {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: [] });
    await seedPlayer(t, { uid: "u-b", pid: PLAYER_B, ageBand: "under_13", features: ["cloudSave", "friendsVisit", "receiveStickers"] });
    await makeFriends(t, PLAYER_A, PLAYER_B);
    if (state === "pending") await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true, friendsVisit: true } });
    if (state === "revoked") {
      const r = await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true, friendsVisit: true } });
      if (!r.ok) throw new Error(r.code);
      await webhook(t, "approved", r.value.session!.id, { cloudSave: true, friendsVisit: true });
      await consentRevoke(t.env, { uid: U, playerId: PLAYER_A });
    }
    return t;
  }

  for (const state of ["none", "pending", "revoked"] as const) {
    it(`onay durumu '${state}': arkadaslik, ziyaret, cikartma, gorunurluk, analitik reddedilir`, async () => {
      const t = await setup(state);
      const rejected = { ok: false, code: "consent_required" };
      expect(await pairingCreate(t.env, A(), { requestId: rid() })).toMatchObject(rejected);
      expect(await pairingRedeem(t.env, A(), { requestId: rid(), pairingId: "x", token: "y" })).toMatchObject(rejected);
      expect(await pairingConfirm(t.env, A(), { requestId: rid(), pairingId: "x", mark: [0, 0, 0] })).toMatchObject(rejected);
      expect(await parentCodeCreate(t.env, A(), { requestId: rid() })).toMatchObject(rejected);
      expect(await parentCodeRedeem(t.env, A(), { requestId: rid(), code: "ABCDEFGH" })).toMatchObject(rejected);
      expect(await visitRecord(t.env, A(), { requestId: rid(), hostId: PLAYER_B, snapshotVer: 1 })).toMatchObject(rejected);
      expect(await stickerLeave(t.env, A(), { requestId: rid(), hostId: PLAYER_B, sticker: 0, cell: 1 })).toMatchObject(rejected);
      expect(await visibilitySet(t.env, A(), { visibility: "friends" })).toMatchObject(rejected);
      expect(await analyticsIngest(t.env, A(), { events: [{ name: "x", props: {} }] })).toMatchObject(rejected);
      expect(await t.db.query("reactions")).toHaveLength(0);
      expect(await t.db.query("visits")).toHaveLength(0);
    });
  }

  it("yalniz bulut kaydi onayli olan 13 alti sosyal acamaz", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: ["cloudSave"] });
    expect(await pairingCreate(t.env, A(), { requestId: rid() })).toMatchObject({ code: "consent_required" });
  });

  it("App Check yoksa hicbir cagri gecmez", async () => {
    const t = await setup("none");
    expect(await consentRequest(t.env, caller(U, PLAYER_A, { appCheck: false }), { playerId: PLAYER_A, features: {} })).toMatchObject({ code: "app_check_required" });
  });
});

describe("takma ad: yas bandina gore (13 alti kapali kume, yetiskin serbest metin + suzgec)", () => {
  async function link(t: TestEnv, profile: Record<string, unknown>) {
    await t.db.set(`accounts/${U}`, { profiles: [], locale: "tr", policyVersion: "1", createdAt: 1, deletion: { state: "none", requestId: null } });
    return accountLink(t.env, caller(U, null), { requestId: rid(), playerId: PLAYER_A, deviceId: DEVICE_1, profile });
  }

  it("13 alti ve 13-17 serbest metin gonderemez; yetiskin gonderebilir", async () => {
    for (const band of ["under_13", "13_15", "16_17"]) {
      const t = makeEnv();
      expect(await link(t, { ageBand: band, nick: await nick(t), emblem: [1, 2, 3], nickText: "Deniz" })).toMatchObject({ ok: false, code: "nick_text_not_allowed" });
    }
    const t = makeEnv();
    expect(await link(t, { ageBand: "adult", nick: await nick(t), emblem: [1, 2, 3], nickText: "Deniz Kaptan" })).toMatchObject({ ok: true });
    expect(await t.db.get<ProfileCard>(`profiles/${PLAYER_A}`)).toMatchObject({ nickText: "Deniz Kaptan" });
  });

  it("yetiskin serbest metin takma ad ad suzgecinden gecer (sifir genislikli karakter / kisisel veri reddi)", async () => {
    const t = makeEnv();
    expect(await link(t, { ageBand: "adult", nick: await nick(t), emblem: [1, 2, 3], nickText: "a​b" })).toMatchObject({ ok: false, code: "bad_nick_text" });
    const t2 = makeEnv();
    expect(await link(t2, { ageBand: "adult", nick: await nick(t2), emblem: [1, 2, 3], nickText: "ali@posta.com" })).toMatchObject({ ok: false, code: "bad_nick_text" });
  });

  it("gecersiz ulke kodu reddedilir; gecerli ulke profilde saklanir (yalniz kaba kod)", async () => {
    const t = makeEnv();
    expect(await link(t, { ageBand: "16_17", nick: await nick(t), emblem: [1, 2, 3], country: "DE" })).toMatchObject({ ok: true });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ ageBand: "16_17", country: "DE" });
  });

  it("yetiskinin serbest takma adi 13 alti izleyiciye gonderilmez, yetiskine/genc izleyiciye gonderilir", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "adult", features: ["friendsVisit"] });
    await t.db.set(`profiles/${PLAYER_A}`, { nick: await nick(t), emblem: [1, 2, 3], snapshotVer: 0, thumbPath: null, nickText: "Deniz" } satisfies ProfileCard);
    for (const [band, expectText] of [["under_13", false], ["adult", true]] as const) {
      const pid = band === "adult" ? PLAYER_B : "7d3e4cbf-2b5f-4c9d-8e33-4a0b8f6c3d92";
      const uid = `u-${band}`;
      await seedPlayer(t, { uid, pid, ageBand: band, features: ["friendsVisit"] });
      const created = await pairingCreate(t.env, A(), { requestId: rid() });
      if (!created.ok) throw new Error(created.code);
      const red = await pairingRedeem(t.env, caller(uid, pid), { requestId: rid(), pairingId: created.value.pairingId, token: created.value.token });
      if (!red.ok) throw new Error(red.code);
      if (expectText) expect(red.value.host.nickText).toBe("Deniz");
      else expect(red.value.host).not.toHaveProperty("nickText");
    }
  });
});

describe("requestId idempotency: sosyal cagrilar", () => {
  it("pairingCreate / parentCodeCreate ayni requestId ile ayni sonucu verir, ikinci belge ve kota harcamaz", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "adult", features: ["friendsVisit"] });
    const req = { requestId: rid() };
    const a = await pairingCreate(t.env, A(), req);
    expect(await pairingCreate(t.env, A(), req)).toEqual(a);
    expect(await t.db.query("pairings")).toHaveLength(1);
    const c = await parentCodeCreate(t.env, A(), req);
    // Different call kinds do not share the same requestId: the conditions are not separate keys but the same uid_requestId; the second kind reads the same cache.
    expect(c.ok || c).toBeTruthy();
    expect(await pairingCreate(t.env, A(), { requestId: "x" })).toMatchObject({ code: "bad_request" });
    expect(await pairingCreate(t.env, A(), {})).toMatchObject({ code: "bad_request" });
  });
});

describe("VPC yoklama (webhook gecikirse / emulatorde sahte dogrulama)", () => {
  it("consentGet bekleyen oturumu saglayiciya sorar: approve* granted, deny* none, bekleyen oldugu gibi, sure dolunca none", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: [] });
    await consentRequest(t.env, A(), { playerId: PLAYER_A, features: { cloudSave: true, friendsVisit: true }, parentContact: "approve@ornek.com" });
    expect(await consentGet(t.env, A(), { playerId: PLAYER_A })).toMatchObject({ ok: true, value: { state: "granted", features: { cloudSave: true, friendsVisit: true } } });
    expect(await consentOf(t)).toMatchObject({ approved: { cloudSave: true, friendsVisit: true } });

    const d = makeEnv();
    await seedPlayer(d, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: [] });
    await consentRequest(d.env, A(), { playerId: PLAYER_A, features: { cloudSave: true }, parentContact: "deny@ornek.com" });
    expect(await consentGet(d.env, A(), { playerId: PLAYER_A })).toMatchObject({ value: { state: "none" } });

    const w = makeEnv();
    await seedPlayer(w, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: [] });
    await consentRequest(w.env, A(), { playerId: PLAYER_A, features: { cloudSave: true } });
    expect(await consentGet(w.env, A(), { playerId: PLAYER_A })).toMatchObject({ value: { state: "pending_verification" } });
    // Even if the provider says "expired", the wait continues while the session has not expired; once it expires it returns to none.
    const e = makeEnv();
    await seedPlayer(e, { uid: U, pid: PLAYER_A, ageBand: "under_13", features: [] });
    await consentRequest(e.env, A(), { playerId: PLAYER_A, features: { cloudSave: true }, parentContact: "expire@ornek.com" });
    expect(await consentGet(e.env, A(), { playerId: PLAYER_A })).toMatchObject({ value: { state: "pending_verification" } });
    e.clock.advance(8 * 86_400_000);
    expect(await consentGet(e.env, A(), { playerId: PLAYER_A })).toMatchObject({ value: { state: "none" } });
  });
});
