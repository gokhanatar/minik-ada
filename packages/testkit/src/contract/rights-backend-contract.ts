import { randomUUID } from "node:crypto";
import { AccountDeleteResponse, ConsentGetResponse, DataSummaryResponse, ExportDataResponse, FriendResolveResponse, PairingConfirmResponse, PairingCreateResponse, PairingRedeemResponse, StickerLeaveResponse } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { expectFail, onboard, requestId, type Actor, type WireHarness } from "./wire-harness";

/**
 * Data rights contract (docs/33 §3.12, docs/42, compliance C-04/C-05, B3): parent area "review data" (`dataSummary`),
 * "export" (`exportData`), "stop online" (`consentRevoke`), "delete account" (`accountDelete` + `deletionCancel`).
 * The same scenarios run against the fake server, the Firebase adapter and the emulator.
 */

async function befriend(a: Actor, b: Actor): Promise<void> {
  const created = PairingCreateResponse.parse(await a.call("pairingCreate", {}));
  const redeemed = PairingRedeemResponse.parse(await b.call("pairingRedeem", { pairingId: created.pairingId, token: created.token }));
  const confirmed = PairingConfirmResponse.parse(await a.call("pairingConfirm", { pairingId: created.pairingId, mark: redeemed.mark }));
  expect(FriendResolveResponse.parse(await a.call("friendResolve", { requestId: confirmed.requestId, approve: true }))).toEqual({ state: "pending_parent" });
  expect(FriendResolveResponse.parse(await b.call("friendResolve", { requestId: confirmed.requestId, approve: true }))).toEqual({ state: "active" });
}

export function rightsBackendContract(name: string, make: () => Promise<WireHarness> | WireHarness, opts: { skip?: boolean } = {}): void {
  describe.skipIf(opts.skip === true)(`Veri hakları arka uç sözleşmesi: ${name}`, () => {
    it("RGT-W01: veriyi incele: kendi profil kartı, onay kaydı ve yalnızca SAYILAR (başkasının verisi yok)", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const empty = DataSummaryResponse.parse(await a.call("dataSummary", {}));
      expect(empty.profile).toMatchObject({ ageBand: "under_13", card: { nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3] } });
      expect(empty.consent).toMatchObject({ state: "granted", features: { cloudSave: true, friendsVisit: true, receiveStickers: true, publishPlans: false } });
      expect(empty.counts).toEqual({ friends: 0, pendingRequests: 0, blocked: 0, visitsMade: 0, stickersReceived: 0, reportsFiled: 0, plansPublished: 0, backups: 0 });
      expect(empty.hasCloudSave).toBe(false);

      await befriend(a, b);
      await b.call("visitRecord", { hostId: a.playerId, snapshotVer: 1 });
      StickerLeaveResponse.parse(await b.call("stickerLeave", { hostId: a.playerId, sticker: 1, cell: 2 }));
      await b.call("report", { targetType: "profile", targetId: a.playerId, category: "other" });
      const forA = DataSummaryResponse.parse(await a.call("dataSummary", {}));
      expect(forA.counts).toMatchObject({ friends: 1, stickersReceived: 1, visitsMade: 0, reportsFiled: 0 });
      const forB = DataSummaryResponse.parse(await b.call("dataSummary", {}));
      expect(forB.counts).toMatchObject({ friends: 1, visitsMade: 1, reportsFiled: 1, stickersReceived: 0 });
      // The summary is for the owner only; it does not open without an active profile.
      const g = await h.guest();
      await expectFail(g.call("dataSummary", {}), "permission-denied", "no_active_profile");
      await expectFail(a.call("dataSummary", { x: 1 }), "invalid-argument", "bad_request");
    });

    it("RGT-W02: dışa aktar: paket yolu hesaba özel; aynı requestId aynı sonucu verir ve hız sınırı harcamaz; günde en çok 2 farklı istek", async () => {
      const h = await make();
      const a = await onboard(h);
      const r1 = requestId("ex");
      const first = ExportDataResponse.parse(await a.guest.call("exportData", { requestId: r1 }));
      expect(first.path).toBe(`exports/${a.guest.uid}/${r1}.zip`);
      expect(first.bytes).toBeGreaterThan(0);
      expect(ExportDataResponse.parse(await a.guest.call("exportData", { requestId: r1 }))).toEqual(first);
      ExportDataResponse.parse(await a.guest.call("exportData", { requestId: requestId("ex") }));
      await expectFail(a.guest.call("exportData", { requestId: requestId("ex") }), "resource-exhausted", "rate_limited");
      // Retries (same requestId) return the first result even when the quota is full.
      expect(ExportDataResponse.parse(await a.guest.call("exportData", { requestId: r1 }))).toEqual(first);
      await expectFail(a.guest.call("exportData", {}), "invalid-argument", "bad_request_id");
      await expectFail(a.guest.call("exportData", { requestId: "x" }), "invalid-argument", "bad_request_id");
      await expectFail(a.guest.call("exportData", { requestId: requestId("ex"), playerId: a.playerId }), "invalid-argument", "bad_request");
    });

    it("RGT-W03: çevrim içini durdur: onay geri çekilir, sosyal çağrılar kapanır; veri incelemesi ve dışa aktarma yine açık (haklar onaya bağlı değil)", async () => {
      const h = await make();
      const a = await onboard(h);
      await a.call("pairingCreate", {});
      expect(await a.call("consentRevoke", { playerId: a.playerId })).toEqual({ ok: true });
      const rec = ConsentGetResponse.parse(await a.call("consentGet", { playerId: a.playerId }));
      expect(rec).toMatchObject({ state: "revoked", features: { cloudSave: false, friendsVisit: false, receiveStickers: false, publishPlans: false } });
      await expectFail(a.call("pairingCreate", {}), "permission-denied", "consent_required");
      await expectFail(a.call("visitRecord", { hostId: randomUUID(), snapshotVer: 1 }), "permission-denied", "consent_required");
      expect(DataSummaryResponse.parse(await a.call("dataSummary", {})).consent).toMatchObject({ state: "revoked" });
      ExportDataResponse.parse(await a.guest.call("exportData", { requestId: requestId("ex") }));
      // Server documents are kept: if consent is granted again (new parental permission) the account resumes where it left off.
      await a.guest.grantConsent(a.playerId, { friendsVisit: true });
      expect(ConsentGetResponse.parse(await a.call("consentGet", { playerId: a.playerId }))).toMatchObject({ state: "granted" });
    });

    it("RGT-W04: hesabı sil: 30 gün geri alma penceresi, tekrar istek AYNI pencereyi verir; bekleyen hesap gizlenir; pencere içinde geri alınır", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      await befriend(a, b);
      const rid = requestId("del");
      const del = AccountDeleteResponse.parse(await a.guest.call("accountDelete", { requestId: rid }));
      expect(del.requestId).toBe(rid);
      expect(del.executeAfter).toBeGreaterThan(0);
      // A repeat request (different requestId) does not extend the window: the first request is returned.
      expect(AccountDeleteResponse.parse(await a.guest.call("accountDelete", { requestId: requestId("del") }))).toEqual(del);
      // Pending deletion: the profile no longer counts as active (it cannot be used by others either).
      await expectFail(a.call("pairingCreate", {}), "permission-denied", "not_owner");
      await expectFail(a.call("dataSummary", {}), "permission-denied", "not_owner");
      // Cancel: only the owner and the right request; a wrong ID is rejected.
      await expectFail(a.guest.call("deletionCancel", { requestId: requestId("zz") }), "invalid-argument", "invalid");
      await expectFail(b.guest.call("deletionCancel", { requestId: rid }), "invalid-argument", "invalid");
      await expectFail(a.guest.call("deletionCancel", {}), "invalid-argument", "bad_request");
      expect(await a.guest.call("deletionCancel", { requestId: rid })).toEqual({ ok: true });
      await expectFail(a.guest.call("deletionCancel", { requestId: rid }), "invalid-argument", "invalid");
      PairingCreateResponse.parse(await a.call("pairingCreate", {}));
      // Malformed request.
      await expectFail(a.guest.call("accountDelete", {}), "invalid-argument", "bad_request_id");
      await expectFail(a.guest.call("accountDelete", { requestId: requestId("del"), playerId: a.playerId }), "invalid-argument", "bad_request");
    });

    it("RGT-W05: pencere kapandıktan sonra silme geri alınamaz (yalnızca sahte sunucuda saat ilerletilebilir)", async () => {
      const h = await make();
      if (!h.advanceTime) return;
      const a = await onboard(h);
      const rid = requestId("del");
      AccountDeleteResponse.parse(await a.guest.call("accountDelete", { requestId: rid }));
      h.advanceTime(31 * 86_400_000);
      await expectFail(a.guest.call("deletionCancel", { requestId: rid }), "failed-precondition", "window_closed");
    });
  });
}
