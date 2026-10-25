import { randomUUID } from "node:crypto";
import { AccountLinkResponse, ConsentGetResponse, ConsentRequestResponse, OkResponse, ProfileActivateResponse } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { ALL_FEATURES, expectFail, linkRequest, onboard, type WireHarness } from "./wire-harness";

/**
 * Hesap ve onay sözleşmesi (docs/40 §3.2, docs/33 §4, docs/29 §3.6): `accountLink`, `profileActivate`,
 * `consentGet`, `consentRequest`, `consentRevoke`. Her yanıt ortak şemadan geçer; hata (sınıf, neden) çifti sınanır.
 * `skip` doğruysa (ör. emülatör yok) takım atlanır.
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
      // Etkinleştirmeden önce profil gerektiren çağrılar `no_active_profile`.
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
      expect(pending).toEqual({ state: "pending_verification" });
      // İstemci kendi onayını yazamaz: istek yalnızca bekleme durumu açar, hiçbir özellik açılmaz.
      const asked = ConsentGetResponse.parse(await a.call("consentGet", { playerId: a.playerId }));
      expect(asked).toMatchObject({ state: "pending_verification", features: { cloudSave: false, friendsVisit: false } });
      await a.guest.grantConsent(a.playerId, ALL_FEATURES);
      const granted = ConsentGetResponse.parse(await a.call("consentGet", { playerId: a.playerId }));
      expect(granted).toMatchObject({ state: "granted", features: ALL_FEATURES });
      // Verilmiş onay ezilmez.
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
  });
}
