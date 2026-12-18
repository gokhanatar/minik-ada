import { randomUUID } from "node:crypto";
import { AccountLinkResponse, ConsentGetResponse, ConsentRequestResponse, ConsentScopesResponse, ModerationCheckResponse, OkResponse, ProfileActivateResponse } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { ALL_FEATURES, expectFail, linkRequest, NO_FEATURES, onboard, requestId, type Actor, type WireHarness } from "./wire-harness";

/**
 * Account and consent contract (docs/40 §3.2, docs/33 §4, docs/29 §3.6): `accountLink`, `profileActivate`,
 * `consentGet`, `consentRequest`, `consentRevoke`. Every response goes through the shared schema; the error (class, reason) pair is tested.
 * If `skip` is true (e.g. no emulator), the suite is skipped.
 */
export function accountBackendContract(name: string, make: () => Promise<WireHarness> | WireHarness, opts: { skip?: boolean } = {}): void {
  describe.skipIf(opts.skip === true)(`Hesap ve onay arka uç sözleşmesi: ${name}`, () => {
    it("ACC-W01: ilk accountLink profili oluşturur, playerId korunur; yanıt şemaya uyar", async () => {
      const g = await (await make()).guest();
      const playerId = randomUUID();
      const r = AccountLinkResponse.parse(await g.call("accountLink", linkRequest(playerId)));
      expect(r).toEqual({ playerId, rekeyed: false, hadCloudSave: false });
    });

    it("ACC-W02: aynı requestId ikinci kez -> aynı sonuç (idempotent); aynı uid ikinci cihaz -> aynı profil", async () => {
      const g = await (await make()).guest();
      const playerId = randomUUID();
      const req = linkRequest(playerId);
      const a = await g.call("accountLink", req);
      expect(await g.call("accountLink", req)).toEqual(a);
      const second = AccountLinkResponse.parse(await g.call("accountLink", linkRequest(playerId, { deviceId: randomUUID() })));
      expect(second).toEqual({ playerId, rekeyed: false, hadCloudSave: false });
    });

    it("ACC-W03: başka hesap aynı playerId ile bağlanırsa kimlik çakışması -> yeni playerId, rekeyed", async () => {
      const h = await make();
      const a = await h.guest();
      const b = await h.guest();
      const playerId = randomUUID();
      await a.call("accountLink", linkRequest(playerId));
      const r = AccountLinkResponse.parse(await b.call("accountLink", linkRequest(playerId)));
      expect(r.rekeyed).toBe(true);
      expect(r.playerId).not.toBe(playerId);
      expect(r.playerId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(r.hadCloudSave).toBe(false);
    });

    it("ACC-W04: yeni profil için profil alanları şart; geçersiz alan ve şema dışı yük reddedilir", async () => {
      const g = await (await make()).guest();
      const noProfile = linkRequest(randomUUID());
      delete (noProfile as { profile?: unknown }).profile;
      await expectFail(g.call("accountLink", noProfile), "failed-precondition", "profile_required");
      await expectFail(g.call("accountLink", linkRequest(randomUUID(), { profile: { ageBand: "under_13", nick: { adjId: "x", nounId: "y" }, emblem: [0, 0, 0] } })), "invalid-argument", "bad_nick");
      await expectFail(g.call("accountLink", linkRequest(randomUUID(), { profile: { ageBand: "toddler", nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [0, 0, 0] } })), "invalid-argument", "bad_age_band");
      await expectFail(g.call("accountLink", linkRequest("not-a-uuid")), "invalid-argument", "bad_player_id");
      await expectFail(g.call("accountLink", { ...linkRequest(randomUUID()), extra: 1 }), "invalid-argument", "bad_request");
    });

    it("ACC-W05: hesap başına profil sınırı 4", async () => {
      const g = await (await make()).guest();
      for (let i = 0; i < 4; i++) await g.call("accountLink", linkRequest(randomUUID()));
      await expectFail(g.call("accountLink", linkRequest(randomUUID())), "failed-precondition", "profile_limit");
    });

    it("ACC-W06: profileActivate yalnızca kendi profilini etkinleştirir; etkin profil yokken profil çağrıları reddedilir", async () => {
      const h = await make();
      const a = await h.guest();
      const b = await h.guest();
      const pa = randomUUID();
      await a.call("accountLink", linkRequest(pa));
      await b.call("accountLink", linkRequest(randomUUID()));
      // Calls that need a profile return `no_active_profile` before activation.
      await expectFail(a.call("consentGet", { playerId: pa }), "permission-denied", "no_active_profile");
      await expectFail(b.call("profileActivate", { playerId: pa }), "permission-denied", "not_owner");
      await expectFail(a.call("profileActivate", { playerId: pa, extra: true }), "invalid-argument", "bad_request");
      const claims = ProfileActivateResponse.parse(await a.call("profileActivate", { playerId: pa }));
      expect(claims).toEqual({ pid: pa, ab: "under_13" });
    });

    it("ACC-W07: onay durum makinesi none -> pending_verification -> granted (yalnızca webhook) -> revoked", async () => {
      const a = await onboard(await make(), { consent: null });
      const none = ConsentGetResponse.parse(await a.call("consentGet", { playerId: a.playerId }));
      expect(none).toMatchObject({ state: "none", features: { cloudSave: false, friendsVisit: false, receiveStickers: false, publishPlans: false } });
      const pending = ConsentRequestResponse.parse(await a.call("consentRequest", { playerId: a.playerId, features: { cloudSave: true, friendsVisit: true } }));
      expect(pending).toMatchObject({ state: "pending_verification", session: { id: expect.any(String) } });
      // The client cannot write its own consent: a request only opens a pending state, no feature is unlocked.
      const asked = ConsentGetResponse.parse(await a.call("consentGet", { playerId: a.playerId }));
      expect(asked).toMatchObject({ state: "pending_verification", features: { cloudSave: false, friendsVisit: false } });
      await a.guest.grantConsent(a.playerId, ALL_FEATURES);
      const granted = ConsentGetResponse.parse(await a.call("consentGet", { playerId: a.playerId }));
      expect(granted).toMatchObject({ state: "granted", features: ALL_FEATURES });
      // Granted consent is not overwritten.
      expect(ConsentRequestResponse.parse(await a.call("consentRequest", { playerId: a.playerId, features: {} }))).toEqual({ state: "granted" });
      expect(OkResponse.parse(await a.call("consentRevoke", { playerId: a.playerId }))).toEqual({ ok: true });
      const revoked = ConsentGetResponse.parse(await a.call("consentGet", { playerId: a.playerId }));
      expect(revoked).toMatchObject({ state: "revoked", features: { cloudSave: false, friendsVisit: false, receiveStickers: false, publishPlans: false } });
    });

    it("ACC-W08: başka profilin onayı okunamaz/yazılamaz/iptal edilemez; şema dışı yük reddedilir", async () => {
      const h = await make();
      const a = await onboard(h, { consent: null });
      const b = await onboard(h, { consent: null });
      await expectFail(a.call("consentGet", { playerId: b.playerId }), "permission-denied", "not_owner");
      await expectFail(a.call("consentRequest", { playerId: b.playerId, features: {} }), "permission-denied", "not_owner");
      await expectFail(a.call("consentRevoke", { playerId: b.playerId }), "permission-denied", "not_owner");
      await expectFail(a.call("consentGet", {}), "invalid-argument", "bad_request");
      await expectFail(a.call("consentRequest", { playerId: a.playerId, features: { friends: true } }), "invalid-argument", "bad_request");
    });

    it("ACC-W09: onaysız profil bile satın alma/şikâyet gibi yerel-öncelikli çağrıları yapabilir; arkadaşlık onay ister", async () => {
      const a = await onboard(await make(), { consent: null });
      await expectFail(a.call("pairingCreate", {}), "permission-denied", "consent_required");
      await expectFail(a.call("parentCodeCreate", {}), "permission-denied", "consent_required");
      expect(await a.call("report", { targetType: "island", targetId: `${randomUUID()}:1`, category: "other" })).toMatchObject({ id: expect.any(String) });
    });

    it("ACC-W10: requestId biçimi denetlenir", async () => {
      const g = await (await make()).guest();
      await expectFail(g.call("accountLink", linkRequest(randomUUID(), { requestId: "x" })), "invalid-argument", "bad_request");
    });

    // ---- Age band + consent model (ADR 0010, docs/29 §3.6): who grants consent is decided ON THE SERVER -----------------

    const consentOf = async (a: Actor) => ConsentGetResponse.parse(await a.call("consentGet", { playerId: a.playerId }))!;
    const sessionOf = (r: unknown): string => {
      const parsed = ConsentRequestResponse.parse(r);
      if (!parsed.session) throw new Error("VPC oturumu bekleniyordu");
      return parsed.session.id;
    };

    it("ACC-W11: yetişkin kendi onayını tek ekranda verir (VPC yok): doğrudan granted, kapsamlar istenen kadar", async () => {
      const a = await onboard(await make(), { consent: null, profile: { ageBand: "adult" } });
      expect(ConsentRequestResponse.parse(await a.call("consentRequest", { playerId: a.playerId, features: { cloudSave: true, friendsVisit: true, receiveStickers: true } }))).toEqual({ state: "granted" });
      expect(await consentOf(a)).toMatchObject({ state: "granted", method: "self_adult", features: { cloudSave: true, friendsVisit: true, receiveStickers: true, publishPlans: false } });
      // Social calls open after consent.
      expect(await a.call("pairingCreate", {})).toMatchObject({ pairingId: expect.any(String) });
      // Sticker/Blueprint scopes cannot be chosen without friendsVisit (docs/29 §3.6 step 6).
      const b = await onboard(await make(), { consent: null, profile: { ageBand: "adult" } });
      await expectFail(b.call("consentRequest", { playerId: b.playerId, features: { publishPlans: true } }), "invalid-argument", "bad_scopes");
    });

    it("ACC-W12: 13 altı: ebeveyn izni (VPC) şart; oturumla eşleşen onay granted, ret none, iptalden sonra eski olay işlemez", async () => {
      const a = await onboard(await make(), { consent: null });
      const sid = sessionOf(await a.call("consentRequest", { playerId: a.playerId, features: { cloudSave: true, friendsVisit: true } }));
      // A wrong session ID is rejected; the state stays pending.
      await expect(a.guest.grantConsent(a.playerId, { cloudSave: true }, { sessionId: "vpc_yok" })).rejects.toThrow();
      expect((await consentOf(a)).state).toBe("pending_verification");
      // Parent declines -> none, no scope opens; a new request opens a new session.
      await a.guest.grantConsent(a.playerId, {}, { sessionId: sid, outcome: "denied" });
      expect(await consentOf(a)).toMatchObject({ state: "none", features: NO_FEATURES });
      await expectFail(a.call("pairingCreate", {}), "permission-denied", "consent_required");
      const sid2 = sessionOf(await a.call("consentRequest", { playerId: a.playerId, features: { cloudSave: true, friendsVisit: true } }));
      expect(sid2).not.toBe(sid);
      await a.guest.grantConsent(a.playerId, { cloudSave: true, friendsVisit: true }, { sessionId: sid2 });
      expect(await consentOf(a)).toMatchObject({ state: "granted", features: { cloudSave: true, friendsVisit: true, receiveStickers: false, publishPlans: false } });
      await a.call("consentRevoke", { playerId: a.playerId });
      await expect(a.guest.grantConsent(a.playerId, { cloudSave: true, friendsVisit: true }, { sessionId: sid2 })).rejects.toThrow();
      expect((await consentOf(a)).state).toBe("revoked");
    });

    it("ACC-W13: 13-17 ülke eşiğine göre: DE'de 16_17 kendisi, 13_15 ebeveyn; ülkesiz hep ebeveyn; US'de 13_15 kendisi; geçersiz ülke reddedilir", async () => {
      const state = async (profile: { ageBand: string; country?: string }): Promise<string> => {
        const a = await onboard(await make(), { consent: null, profile });
        return ConsentRequestResponse.parse(await a.call("consentRequest", { playerId: a.playerId, features: { cloudSave: true } })).state;
      };
      expect(await state({ ageBand: "16_17", country: "DE" })).toBe("granted");
      expect(await state({ ageBand: "13_15", country: "DE" })).toBe("pending_verification");
      expect(await state({ ageBand: "16_17", country: "TR" })).toBe("pending_verification");
      expect(await state({ ageBand: "16_17" })).toBe("pending_verification");
      expect(await state({ ageBand: "13_15", country: "US" })).toBe("granted");
      expect(await state({ ageBand: "under_13", country: "US" })).toBe("pending_verification");
      const g = await (await make()).guest();
      for (const country of ["de", "DEU", "1A"]) await expectFail(g.call("accountLink", linkRequest(randomUUID(), { profile: { ageBand: "adult", nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [0, 0, 0], country } })), "invalid-argument", "bad_request");
    });

    it("ACC-W14: izin kapsamları aç/kapa: doğrulanmışın içinde serbest, ötesi 13 altında scope_not_verified, yetişkinde serbest", async () => {
      const kid = await onboard(await make(), { consent: { ...NO_FEATURES, cloudSave: true, friendsVisit: true } });
      const all = (o: Partial<typeof NO_FEATURES>) => ({ ...NO_FEATURES, ...o });
      const off = ConsentScopesResponse.parse(await kid.call("consentScopes", { playerId: kid.playerId, features: all({ cloudSave: true }) }));
      expect(off).toMatchObject({ state: "granted", features: all({ cloudSave: true }) });
      await expectFail(kid.call("pairingCreate", {}), "permission-denied", "consent_required");
      expect(ConsentScopesResponse.parse(await kid.call("consentScopes", { playerId: kid.playerId, features: all({ cloudSave: true, friendsVisit: true }) })).features.friendsVisit).toBe(true);
      await expectFail(kid.call("consentScopes", { playerId: kid.playerId, features: all({ cloudSave: true, friendsVisit: true, receiveStickers: true }) }), "permission-denied", "scope_not_verified");
      await expectFail(kid.call("consentScopes", { playerId: kid.playerId, features: all({ receiveStickers: true }) }), "invalid-argument", "bad_scopes");
      await expectFail(kid.call("consentScopes", { playerId: kid.playerId, features: { cloudSave: true } }), "invalid-argument", "bad_request");
      // Upgrade: a new scope needs a new session; existing scopes are not cut; it opens once approved.
      const up = ConsentRequestResponse.parse(await kid.call("consentRequest", { playerId: kid.playerId, features: { receiveStickers: true } }));
      expect(up).toMatchObject({ state: "granted", session: { id: expect.any(String) } });
      expect((await consentOf(kid)).features).toMatchObject({ friendsVisit: true, receiveStickers: false });
      await kid.guest.grantConsent(kid.playerId, { receiveStickers: true }, { sessionId: up.session!.id });
      expect((await consentOf(kid)).features).toMatchObject({ cloudSave: true, friendsVisit: true, receiveStickers: true });
      // Someone else's profile and a profile without consent.
      const other = await onboard(await make(), { consent: null });
      await expectFail(other.call("consentScopes", { playerId: other.playerId, features: all({}) }), "permission-denied", "consent_required");
      await expectFail(kid.call("consentScopes", { playerId: other.playerId, features: all({}) }), "permission-denied", "not_owner");
      // Adult: own consent, scopes unrestricted.
      const adult = await onboard(await make(), { consent: null, profile: { ageBand: "adult" } });
      await adult.call("consentRequest", { playerId: adult.playerId, features: { cloudSave: true } });
      expect(ConsentScopesResponse.parse(await adult.call("consentScopes", { playerId: adult.playerId, features: all({ cloudSave: true, friendsVisit: true, publishPlans: true }) })).features).toEqual(all({ cloudSave: true, friendsVisit: true, publishPlans: true }));
    });

    it("ACC-W15: takma ad yaş bandına göre: 13 altı/13-17 serbest metin yok; yetişkin serbest metin + süzgeç", async () => {
      const g = await (await make()).guest();
      const profile = (ageBand: string, nickText: string) => ({ ageBand, nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [0, 0, 0] as [number, number, number], nickText });
      for (const band of ["under_13", "13_15", "16_17"]) await expectFail(g.call("accountLink", linkRequest(randomUUID(), { profile: profile(band, "Deniz") })), "failed-precondition", "nick_text_not_allowed");
      await expectFail(g.call("accountLink", linkRequest(randomUUID(), { profile: profile("adult", "a\u200bb") })), "invalid-argument", "bad_nick_text");
      await expectFail(g.call("accountLink", linkRequest(randomUUID(), { profile: profile("adult", "ali@posta.com") })), "invalid-argument", "bad_nick_text");
      await expectFail(g.call("accountLink", linkRequest(randomUUID(), { profile: profile("adult", "") })), "invalid-argument", "bad_request");
      await expectFail(g.call("accountLink", linkRequest(randomUUID(), { profile: profile("adult", "x".repeat(25)) })), "invalid-argument", "bad_request");
      const id = randomUUID();
      expect(AccountLinkResponse.parse(await g.call("accountLink", linkRequest(id, { profile: profile("adult", "Deniz Kaptan") })))).toMatchObject({ playerId: id });
    });

    it("ACC-W16: moderationCheck tek tel sözleşmesi {kind,text,locale} -> {status,category}", async () => {
      const g = await (await make()).guest();
      expect(ModerationCheckResponse.parse(await g.call("moderationCheck", { kind: "name", text: "Mavi Ada", locale: "tr" }))).toEqual({ status: "approved", category: null });
      const bad = ModerationCheckResponse.parse(await g.call("moderationCheck", { kind: "name", text: "a\u200bb" }));
      expect(bad.status).toBe("rejected");
      expect(bad.category).toEqual(expect.any(String));
      await expectFail(g.call("moderationCheck", { text: "Mavi Ada" }), "invalid-argument", "bad_request");
      await expectFail(g.call("moderationCheck", { kind: "name", text: "x", playerId: "y" }), "invalid-argument", "bad_request");
      await expectFail(g.call("moderationCheck", { kind: "drawing", text: "x" }), "invalid-argument", "bad_request");
    });

    it("ACC-W17: 13 altı onaysızken (none, bekleyen, reddedilen, iptal) hiçbir sosyal çağrı sunucuda geçmez; yetişkin onaysız da geçmez", async () => {
      const h = await make();
      const social = async (a: Actor): Promise<void> => {
        await expectFail(a.call("pairingCreate", {}), "permission-denied", "consent_required");
        await expectFail(a.call("parentCodeCreate", {}), "permission-denied", "consent_required");
        await expectFail(a.call("pairingRedeem", { pairingId: "x", token: "y" }), "permission-denied", "consent_required");
        await expectFail(a.call("parentCodeRedeem", { code: "ABCDEFGH" }), "permission-denied", "consent_required");
        await expectFail(a.call("visitRecord", { hostId: randomUUID(), snapshotVer: 1 }), "permission-denied", "consent_required");
        await expectFail(a.call("stickerLeave", { hostId: randomUUID(), sticker: 0, cell: 0 }), "permission-denied", "consent_required");
      };
      const none = await onboard(h, { consent: null });
      await social(none);
      const pending = await onboard(h, { consent: null });
      sessionOf(await pending.call("consentRequest", { playerId: pending.playerId, features: { cloudSave: true, friendsVisit: true } }));
      await social(pending);
      const denied = await onboard(h, { consent: null });
      const sid = sessionOf(await denied.call("consentRequest", { playerId: denied.playerId, features: { friendsVisit: true } }));
      await denied.guest.grantConsent(denied.playerId, {}, { sessionId: sid, outcome: "denied" });
      await social(denied);
      const revoked = await onboard(h);
      await revoked.call("consentRevoke", { playerId: revoked.playerId });
      await social(revoked);
      const adult = await onboard(h, { consent: null, profile: { ageBand: "adult" } });
      await social(adult);
      // Reporting is open even without consent, for child safety (ACC-W09).
      expect(await none.call("report", { targetType: "profile", targetId: randomUUID(), category: "other" })).toMatchObject({ id: expect.any(String) });
      expect(requestId("x")).toMatch(/^x-/);
    });

    it("ACC-W18: sahte ebeveyn doğrulaması (emülatör sağlayıcısı): approve* -> granted, deny* -> none; sağlayıcıya yoklama consentGet ile", async () => {
      const h = await make();
      const ok1 = await onboard(h, { consent: null });
      sessionOf(await ok1.call("consentRequest", { playerId: ok1.playerId, features: { cloudSave: true, friendsVisit: true }, parentContact: "approve@ornek.com" }));
      expect(await consentOf(ok1)).toMatchObject({ state: "granted", features: { cloudSave: true, friendsVisit: true, receiveStickers: false, publishPlans: false } });
      expect(await ok1.call("pairingCreate", {})).toMatchObject({ pairingId: expect.any(String) });
      const no = await onboard(h, { consent: null });
      sessionOf(await no.call("consentRequest", { playerId: no.playerId, features: { cloudSave: true, friendsVisit: true }, parentContact: "deny@ornek.com" }));
      expect(await consentOf(no)).toMatchObject({ state: "none", features: NO_FEATURES });
      await expectFail(no.call("pairingCreate", {}), "permission-denied", "consent_required");
      // Plain email: the provider stays pending (the parent has not verified yet).
      const wait = await onboard(h, { consent: null });
      sessionOf(await wait.call("consentRequest", { playerId: wait.playerId, features: { cloudSave: true }, parentContact: "anne@ornek.com" }));
      expect((await consentOf(wait)).state).toBe("pending_verification");
    });
  });
}
