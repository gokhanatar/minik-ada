import { randomUUID } from "node:crypto";
import {
  EmptyResponse,
  FriendResolveResponse,
  PairingConfirmResponse,
  PairingCreateResponse,
  PairingRedeemResponse,
  ParentCodeCreateResponse,
  ParentCodeRedeemResponse,
  ReportResponse,
  StickerLeaveResponse,
  type PairingMark,
} from "@minik/schema";
import { describe, expect, it } from "vitest";
import { ALL_FEATURES, expectFail, onboard, type Actor, type WireHarness } from "./wire-harness";

/**
 * Sosyal sözleşme (docs/29 §3.8–3.10, docs/33 §3.5): yan yana QR ve ebeveyn koduyla arkadaşlık, istek çözümü,
 * silme/engelleme, ziyaret kaydı, çıkartma, şikâyet. İki ebeveyn = iki ayrı hesap; her ebeveyn kendi tarafını onaylar.
 */

const resolve = (a: Actor, requestId: string, approve: boolean) => a.call("friendResolve", { requestId, approve });

/** Yan yana QR akışı: A ev sahibi, B tarayan. Dönen `requestId` iki ebeveynin çözeceği istektir. */
async function pair(a: Actor, b: Actor): Promise<{ requestId: string; mark: PairingMark }> {
  const created = PairingCreateResponse.parse(await a.call("pairingCreate", {}));
  const redeemed = PairingRedeemResponse.parse(await b.call("pairingRedeem", { pairingId: created.pairingId, token: created.token }));
  const confirmed = PairingConfirmResponse.parse(await a.call("pairingConfirm", { pairingId: created.pairingId, mark: redeemed.mark }));
  expect(confirmed.fromPlayerId).toBe(b.playerId);
  return { requestId: confirmed.requestId, mark: redeemed.mark };
}

async function befriend(a: Actor, b: Actor): Promise<void> {
  const { requestId } = await pair(a, b);
  expect(FriendResolveResponse.parse(await resolve(a, requestId, true))).toEqual({ state: "pending_parent" });
  expect(FriendResolveResponse.parse(await resolve(b, requestId, true))).toEqual({ state: "active" });
}

const friendIds = async (a: Actor): Promise<string[]> => (await a.guest.friends(a.playerId)).filter((f) => f.status === "active").map((f) => f.id);

export function socialBackendContract(name: string, make: () => Promise<WireHarness> | WireHarness, opts: { skip?: boolean } = {}): void {
  describe.skipIf(opts.skip === true)(`Sosyal arka uç sözleşmesi: ${name}`, () => {
    it("SOC-W01: yan yana QR: oluştur -> kullan (ev sahibi kartı + işaret) -> doğrula -> iki ebeveyn onayı -> iki tarafta arkadaş", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const created = PairingCreateResponse.parse(await a.call("pairingCreate", {}));
      expect(created.expiresAt).toBeGreaterThan(0);
      const redeemed = PairingRedeemResponse.parse(await b.call("pairingRedeem", { pairingId: created.pairingId, token: created.token }));
      // Ev sahibinin kartı: amblem + takma ad kimlikleri (docs/29 §3.8 adım 2); ham ad/oyuncu kimliği yok.
      expect(redeemed.host).toMatchObject({ nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3], snapshotVer: 0 });
      const confirmed = PairingConfirmResponse.parse(await a.call("pairingConfirm", { pairingId: created.pairingId, mark: redeemed.mark }));
      expect(confirmed.fromPlayerId).toBe(b.playerId);
      // İstek `pending_parent`; tek ebeveyn onayı arkadaşlık kurmaz.
      expect(await friendIds(a)).toEqual([]);
      expect(FriendResolveResponse.parse(await resolve(a, confirmed.requestId, true))).toEqual({ state: "pending_parent" });
      expect(await friendIds(a)).toEqual([]);
      expect(FriendResolveResponse.parse(await resolve(b, confirmed.requestId, true))).toEqual({ state: "active" });
      expect(await friendIds(a)).toEqual([b.playerId]);
      expect(await friendIds(b)).toEqual([a.playerId]);
    });

    it("SOC-W02: eşleşme belirteci tek kullanımlık; yanlış belirteç/kimlik reddedilir; kendi belirteci kullanılamaz", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const c = await onboard(h);
      const created = PairingCreateResponse.parse(await a.call("pairingCreate", {}));
      await expectFail(a.call("pairingRedeem", { pairingId: created.pairingId, token: created.token }), "failed-precondition", "self_pairing");
      await expectFail(b.call("pairingRedeem", { pairingId: created.pairingId, token: "yanlis" }), "failed-precondition", "pairing_invalid");
      await expectFail(b.call("pairingRedeem", { pairingId: "yok", token: created.token }), "failed-precondition", "pairing_invalid");
      PairingRedeemResponse.parse(await b.call("pairingRedeem", { pairingId: created.pairingId, token: created.token }));
      await expectFail(c.call("pairingRedeem", { pairingId: created.pairingId, token: created.token }), "failed-precondition", "pairing_invalid");
    });

    it("SOC-W03: eşleşme işareti yanlışsa istek açılmaz; doğrusuyla yeniden denenebilir; ev sahibi dışındakiler onaylayamaz", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const created = PairingCreateResponse.parse(await a.call("pairingCreate", {}));
      const redeemed = PairingRedeemResponse.parse(await b.call("pairingRedeem", { pairingId: created.pairingId, token: created.token }));
      const wrong: PairingMark = [(redeemed.mark[0] + 1) % 12, redeemed.mark[1], redeemed.mark[2]];
      await expectFail(a.call("pairingConfirm", { pairingId: created.pairingId, mark: wrong }), "failed-precondition", "mark_mismatch");
      await expectFail(b.call("pairingConfirm", { pairingId: created.pairingId, mark: redeemed.mark }), "failed-precondition", "pairing_invalid");
      await expectFail(a.call("pairingConfirm", { pairingId: created.pairingId, mark: [12, 0, 0] }), "invalid-argument", "bad_request");
      PairingConfirmResponse.parse(await a.call("pairingConfirm", { pairingId: created.pairingId, mark: redeemed.mark }));
    });

    it("SOC-W04: eşleşme belirteci 120 sn sonra geçersiz (yalnızca sahte sunucuda saat ilerletilebilir)", async () => {
      const h = await make();
      if (!h.advanceTime) return;
      const a = await onboard(h);
      const b = await onboard(h);
      const created = PairingCreateResponse.parse(await a.call("pairingCreate", {}));
      h.advanceTime(121_000);
      await expectFail(b.call("pairingRedeem", { pairingId: created.pairingId, token: created.token }), "failed-precondition", "pairing_expired");
    });

    it("SOC-W05: ebeveyn kodu: 8 karakter, büyük/küçük harf ve boşluk farkı yok; tek kullanımlık; istek iki ebeveyn onayıyla arkadaşlık olur", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const c = await onboard(h);
      const code = ParentCodeCreateResponse.parse(await a.call("parentCodeCreate", {})).code;
      const redeemed = ParentCodeRedeemResponse.parse(await b.call("parentCodeRedeem", { code: ` ${code.toLowerCase()} ` }));
      expect(redeemed.host).toMatchObject({ nick: { adjId: "nick.adj.parlak_01" } });
      await expectFail(c.call("parentCodeRedeem", { code }), "failed-precondition", "code_invalid");
      await expectFail(a.call("parentCodeRedeem", { code }), "failed-precondition", "code_invalid");
      expect(FriendResolveResponse.parse(await resolve(b, redeemed.requestId, true))).toEqual({ state: "pending_parent" });
      expect(FriendResolveResponse.parse(await resolve(a, redeemed.requestId, true))).toEqual({ state: "active" });
      expect(await friendIds(a)).toEqual([b.playerId]);
      expect(await friendIds(b)).toEqual([a.playerId]);
    });

    it("SOC-W06: hatalı kod denemesi profil başına saatte 5; aşılınca rate_limited", async () => {
      const h = await make();
      const a = await onboard(h);
      for (let i = 0; i < 5; i++) await expectFail(a.call("parentCodeRedeem", { code: `ZZZZZZ${i}K` }), "failed-precondition", "code_invalid");
      await expectFail(a.call("parentCodeRedeem", { code: "ZZZZZZZZ" }), "resource-exhausted", "rate_limited");
    });

    it("SOC-W07: ebeveyn reddi sessizdir: istek düşer, arkadaşlık kurulmaz, aynı istek yeniden çözülemez; üçüncü hesap taraf değil", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const c = await onboard(h);
      const { requestId } = await pair(a, b);
      await expectFail(resolve(c, requestId, true), "permission-denied", "not_party");
      expect(FriendResolveResponse.parse(await resolve(b, requestId, false))).toEqual({ state: "declined" });
      expect(await friendIds(a)).toEqual([]);
      await expectFail(resolve(a, requestId, true), "failed-precondition", "request_invalid");
      await expectFail(resolve(a, "yok", true), "failed-precondition", "request_invalid");
      await expectFail(a.call("friendResolve", { requestId, approve: "evet" }), "invalid-argument", "bad_request");
    });

    it("SOC-W08: arkadaş silme tek taraflı ve anında, iki taraftan düşer, tekrarı zararsız; silinen yeniden eşleşebilir", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      await befriend(a, b);
      expect(EmptyResponse.parse(await a.call("friendRemove", { friendId: b.playerId, block: false }))).toEqual({});
      expect(await friendIds(a)).toEqual([]);
      expect(await friendIds(b)).toEqual([]);
      expect(EmptyResponse.parse(await a.call("friendRemove", { friendId: b.playerId, block: false }))).toEqual({});
      await befriend(a, b);
      expect(await friendIds(a)).toEqual([b.playerId]);
      await expectFail(a.call("friendRemove", { friendId: b.playerId }), "invalid-argument", "bad_request");
    });

    it("SOC-W09: engelleme silme + yeniden eşleşmeyi kalıcı kapatır (QR ve kod yolu); engellenen çıkartma bırakamaz", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      await befriend(a, b);
      expect(EmptyResponse.parse(await a.call("friendBlock", { friendId: b.playerId }))).toEqual({});
      expect(await friendIds(a)).toEqual([]);
      expect(await friendIds(b)).toEqual([]);
      const created = PairingCreateResponse.parse(await a.call("pairingCreate", {}));
      await expectFail(b.call("pairingRedeem", { pairingId: created.pairingId, token: created.token }), "failed-precondition", "pairing_invalid");
      const code = ParentCodeCreateResponse.parse(await a.call("parentCodeCreate", {})).code;
      await expectFail(b.call("parentCodeRedeem", { code }), "failed-precondition", "code_invalid");
      await expectFail(b.call("stickerLeave", { hostId: a.playerId, sticker: 1, cell: 0 }), "failed-precondition", "rejected");
      await expectFail(a.call("friendBlock", { friendId: b.playerId, block: true }), "invalid-argument", "bad_request");
    });

    it("SOC-W10: ziyaret kaydı yalnızca aktif arkadaş adası ve ziyaret onayıyla", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const nobody = await onboard(h, { consent: null });
      await expectFail(b.call("visitRecord", { hostId: a.playerId, snapshotVer: 1 }), "failed-precondition", "not_friend");
      await befriend(a, b);
      expect(EmptyResponse.parse(await b.call("visitRecord", { hostId: a.playerId, snapshotVer: 1 }))).toEqual({});
      await expectFail(nobody.call("visitRecord", { hostId: a.playerId, snapshotVer: 1 }), "permission-denied", "consent_required");
      await expectFail(b.call("visitRecord", { hostId: a.playerId, snapshotVer: -1 }), "invalid-argument", "bad_request");
    });

    it("SOC-W11: çıkartma: arkadaş adasına bırakılır, ev sahibinin kutusuna düşer, ev sahibi kaldırır; ziyaretçi kaldıramaz", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      await befriend(a, b);
      const left = StickerLeaveResponse.parse(await b.call("stickerLeave", { hostId: a.playerId, sticker: 3, cell: 10, targetUid: 7 }));
      expect(await a.guest.inbox(a.playerId)).toEqual([{ id: left.id, sticker: 3 }]);
      await expectFail(b.call("stickerDismiss", { reactionId: left.id }), "failed-precondition", "not_found");
      expect(EmptyResponse.parse(await a.call("stickerDismiss", { reactionId: left.id }))).toEqual({});
      expect(await a.guest.inbox(a.playerId)).toEqual([]);
      await expectFail(a.call("stickerDismiss", { reactionId: left.id }), "failed-precondition", "not_found");
    });

    it("SOC-W12: çıkartma kuralları: kapalı küme (0..7), arkadaş şartı, ev sahibi onayı, aynı adaya günde en çok 3", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const stranger = await onboard(h);
      const closed = await onboard(h, { consent: { ...ALL_FEATURES, receiveStickers: false } });
      await befriend(a, b);
      await befriend(closed, b);
      await expectFail(b.call("stickerLeave", { hostId: a.playerId, sticker: 8, cell: 0 }), "invalid-argument", "bad_sticker");
      await expectFail(b.call("stickerLeave", { hostId: a.playerId, sticker: 1, cell: 70000 }), "invalid-argument", "bad_request");
      await expectFail(b.call("stickerLeave", { hostId: a.playerId, sticker: 1 }), "invalid-argument", "bad_request");
      await expectFail(stranger.call("stickerLeave", { hostId: a.playerId, sticker: 1, cell: 0 }), "failed-precondition", "rejected");
      await expectFail(b.call("stickerLeave", { hostId: closed.playerId, sticker: 1, cell: 0 }), "failed-precondition", "rejected");
      for (let i = 0; i < 3; i++) StickerLeaveResponse.parse(await b.call("stickerLeave", { hostId: a.playerId, sticker: i, cell: i }));
      await expectFail(b.call("stickerLeave", { hostId: a.playerId, sticker: 4, cell: 0 }), "failed-precondition", "rejected");
      expect(await a.guest.inbox(a.playerId)).toHaveLength(3);
    });

    it("SOC-W13: şikâyet: dört kategori ve üç hedef türü; biçim dışı yük reddedilir; not 200 karakteri aşamaz", async () => {
      const h = await make();
      const a = await onboard(h);
      for (const category of ["offensive", "bothering", "impersonation", "other"] as const) {
        expect(ReportResponse.parse(await a.call("report", { targetType: "island", targetId: `${randomUUID()}:1`, category })).id.length).toBeGreaterThan(0);
      }
      ReportResponse.parse(await a.call("report", { targetType: "plan", targetId: "plan.x_01", category: "other" }));
      ReportResponse.parse(await a.call("report", { targetType: "profile", targetId: randomUUID(), category: "bothering" }));
      await expectFail(a.call("report", { targetType: "island", targetId: "x", category: "hurtful" }), "invalid-argument", "bad_request");
      await expectFail(a.call("report", { targetType: "photo", targetId: "x", category: "other" }), "invalid-argument", "bad_request");
      await expectFail(a.call("report", { targetType: "island", targetId: "x", category: "other", note: "n".repeat(201) }), "invalid-argument", "bad_request");
      await expectFail(a.call("report", { targetType: "island", targetId: "x".repeat(97), category: "other" }), "invalid-argument", "bad_request");
    });

    it("SOC-W14: profil etkin değilken sosyal çağrılar reddedilir (kimlik sunucu talebinden gelir, istek gövdesinden değil)", async () => {
      const h = await make();
      const g = await h.guest();
      await expectFail(g.call("pairingCreate", {}), "permission-denied", "no_active_profile");
      await expectFail(g.call("friendRemove", { friendId: randomUUID(), block: false }), "permission-denied", "no_active_profile");
    });
  });
}
