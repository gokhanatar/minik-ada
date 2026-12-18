import { randomUUID } from "node:crypto";
import {
  BlockListResponse,
  EmptyResponse,
  FriendListResponse,
  FriendRequestListResponse,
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
import { ALL_FEATURES, expectFail, onboard, requestId, type Actor, type WireHarness } from "./wire-harness";

/**
 * Social contract (docs/29 §3.8–3.10, docs/33 §3.5): friendship via side-by-side QR and parent code, request resolution,
 * remove/block, visit log, stickers, reports. Two parents = two separate accounts; each parent approves its own side.
 */

const resolve = (a: Actor, requestId: string, approve: boolean) => a.call("friendResolve", { requestId, approve });

/** Side-by-side QR flow: A is the host, B scans. The returned `requestId` is the request both parents resolve. */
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
      // The host's card: emblem + nickname IDs (docs/29 §3.8 step 2); no raw name/player ID.
      expect(redeemed.host).toMatchObject({ nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3], snapshotVer: 0 });
      const confirmed = PairingConfirmResponse.parse(await a.call("pairingConfirm", { pairingId: created.pairingId, mark: redeemed.mark }));
      expect(confirmed.fromPlayerId).toBe(b.playerId);
      // The request is `pending_parent`; one parent's approval does not create the friendship.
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

    it("SOC-W15: requestId zorunlu (belge oluşturan çağrılar); yeniden deneme aynı sonucu verir, ikinci belge/kota harcamaz", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      // requestId missing or malformed -> bad_request (raw call: `guest.call`).
      for (const [name, data] of [
        ["pairingCreate", {}],
        ["parentCodeCreate", {}],
        ["visitRecord", { hostId: a.playerId, snapshotVer: 1 }],
        ["stickerLeave", { hostId: a.playerId, sticker: 0, cell: 0 }],
        ["report", { targetType: "island", targetId: "x", category: "other" }],
      ] as const) {
        await expectFail(b.guest.call(name, data), "invalid-argument", "bad_request");
        await expectFail(b.guest.call(name, { ...data, requestId: "x" }), "invalid-argument", "bad_request");
      }
      // pairingCreate: same requestId -> same token/ID.
      const rq = requestId("pc");
      const c1 = PairingCreateResponse.parse(await a.guest.call("pairingCreate", { requestId: rq }));
      expect(PairingCreateResponse.parse(await a.guest.call("pairingCreate", { requestId: rq }))).toEqual(c1);
      // pairingRedeem: if the response is lost, a retry gets the same result rather than `pairing_invalid`.
      const rr = requestId("pr");
      const red1 = PairingRedeemResponse.parse(await b.guest.call("pairingRedeem", { requestId: rr, pairingId: c1.pairingId, token: c1.token }));
      expect(PairingRedeemResponse.parse(await b.guest.call("pairingRedeem", { requestId: rr, pairingId: c1.pairingId, token: c1.token }))).toEqual(red1);
      // pairingConfirm: no second request document is opened.
      const rc = requestId("cf");
      const conf1 = PairingConfirmResponse.parse(await a.guest.call("pairingConfirm", { requestId: rc, pairingId: c1.pairingId, mark: red1.mark }));
      expect(PairingConfirmResponse.parse(await a.guest.call("pairingConfirm", { requestId: rc, pairingId: c1.pairingId, mark: red1.mark }))).toEqual(conf1);
      await a.call("friendResolve", { requestId: conf1.requestId, approve: true });
      await b.call("friendResolve", { requestId: conf1.requestId, approve: true });
      // parentCodeCreate / parentCodeRedeem.
      const rk = requestId("pk");
      const k1 = ParentCodeCreateResponse.parse(await a.guest.call("parentCodeCreate", { requestId: rk }));
      expect(ParentCodeCreateResponse.parse(await a.guest.call("parentCodeCreate", { requestId: rk }))).toEqual(k1);
      // stickerLeave: same requestId twice -> one sticker, one quota; different requestId -> new sticker.
      const rs = requestId("st");
      const s1 = StickerLeaveResponse.parse(await b.guest.call("stickerLeave", { requestId: rs, hostId: a.playerId, sticker: 1, cell: 2 }));
      expect(StickerLeaveResponse.parse(await b.guest.call("stickerLeave", { requestId: rs, hostId: a.playerId, sticker: 1, cell: 2 }))).toEqual(s1);
      expect(await a.guest.inbox(a.playerId)).toHaveLength(1);
      StickerLeaveResponse.parse(await b.guest.call("stickerLeave", { requestId: requestId("st"), hostId: a.playerId, sticker: 2, cell: 3 }));
      expect(await a.guest.inbox(a.playerId)).toHaveLength(2);
      // visitRecord / report.
      const rv = requestId("vr");
      expect(EmptyResponse.parse(await b.guest.call("visitRecord", { requestId: rv, hostId: a.playerId, snapshotVer: 1 }))).toEqual({});
      expect(EmptyResponse.parse(await b.guest.call("visitRecord", { requestId: rv, hostId: a.playerId, snapshotVer: 1 }))).toEqual({});
      const rp = requestId("rp");
      const rep = ReportResponse.parse(await b.guest.call("report", { requestId: rp, targetType: "profile", targetId: a.playerId, category: "other" }));
      expect(ReportResponse.parse(await b.guest.call("report", { requestId: rp, targetType: "profile", targetId: a.playerId, category: "other" }))).toEqual(rep);
    });

    it("SOC-W16: yetişkinin serbest takma adı 13 altı izleyiciye gönderilmez; yetişkin/genç izleyiciye gönderilir", async () => {
      const h = await make();
      const host = await onboard(h, { profile: { ageBand: "adult", nickText: "Deniz Kaptan" } });
      const child = await onboard(h);
      const adult = await onboard(h, { profile: { ageBand: "adult", nickText: "Ayşe" } });
      const forChild = PairingCreateResponse.parse(await host.call("pairingCreate", {}));
      const seenByChild = PairingRedeemResponse.parse(await child.call("pairingRedeem", { pairingId: forChild.pairingId, token: forChild.token }));
      expect(seenByChild.host).not.toHaveProperty("nickText");
      expect(seenByChild.host.nick).toEqual({ adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" });
      const forAdult = PairingCreateResponse.parse(await host.call("pairingCreate", {}));
      const seenByAdult = PairingRedeemResponse.parse(await adult.call("pairingRedeem", { pairingId: forAdult.pairingId, token: forAdult.token }));
      expect(seenByAdult.host.nickText).toBe("Deniz Kaptan");
      // The child band carries no free text on its own card.
      const codeForChild = ParentCodeCreateResponse.parse(await child.call("parentCodeCreate", {}));
      const seenByHost = ParentCodeRedeemResponse.parse(await host.call("parentCodeRedeem", { code: codeForChild.code }));
      expect(seenByHost.host).not.toHaveProperty("nickText");
    });

    // ---- Parent area (B3): parental approval for each under-13 friendship, pending request list, block management ----------

    it("SOC-W17: 13 altı: HER arkadaşlık tek tek onaylanır (bir isteğin onayı diğerine geçmez); tek taraf onayı arkadaşlık kurmaz", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const c = await onboard(h);
      const r1 = (await pair(a, b)).requestId;
      const r2 = (await pair(a, c)).requestId;
      expect(FriendResolveResponse.parse(await resolve(a, r1, true))).toEqual({ state: "pending_parent" });
      // Even though side c approved, a's parent did not approve the a-c request: the r1 approval does not carry over to r2.
      expect(FriendResolveResponse.parse(await resolve(c, r2, true))).toEqual({ state: "pending_parent" });
      expect(await friendIds(a)).toEqual([]);
      expect(FriendResolveResponse.parse(await resolve(b, r1, true))).toEqual({ state: "active" });
      expect(await friendIds(a)).toEqual([b.playerId]);
      expect(await friendIds(c)).toEqual([]);
      expect(FriendResolveResponse.parse(await resolve(a, r2, true))).toEqual({ state: "active" });
      expect(await friendIds(a)).toEqual([b.playerId, c.playerId].sort());
    });

    it("SOC-W18: onay geri çekilince bekleyen istekler düşer; onaysız profil istek listesini göremez ve onaylayamaz", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const { requestId } = await pair(a, b);
      expect(FriendResolveResponse.parse(await resolve(a, requestId, true))).toEqual({ state: "pending_parent" });
      expect((await b.call("consentRevoke", { playerId: b.playerId })) as object).toEqual({ ok: true });
      // Unapproved side: list and approval are closed; the request itself has been dropped.
      await expectFail(b.call("friendRequestList", {}), "permission-denied", "consent_required");
      await expectFail(resolve(b, requestId, true), "failed-precondition", "request_invalid");
      expect(FriendRequestListResponse.parse(await a.call("friendRequestList", {})).items).toEqual([]);
      expect(await friendIds(a)).toEqual([]);
      expect(await friendIds(b)).toEqual([]);
    });

    it("SOC-W19: yetişkin ile 13 altı: yetişkin tek başına arkadaşlık kuramaz (çocuğun ebeveyni de onaylar); çocuğa serbest takma ad gösterilmez; yetişkin yalnız hazır çıkartma bırakır", async () => {
      const h = await make();
      const adult = await onboard(h, { profile: { ageBand: "adult", nickText: "Deniz Kaptan" } });
      const child = await onboard(h);
      const code = ParentCodeCreateResponse.parse(await adult.call("parentCodeCreate", {})).code;
      const redeemed = ParentCodeRedeemResponse.parse(await child.call("parentCodeRedeem", { code }));
      expect(redeemed.host).not.toHaveProperty("nickText");
      expect(FriendResolveResponse.parse(await resolve(adult, redeemed.requestId, true))).toEqual({ state: "pending_parent" });
      expect(await friendIds(adult)).toEqual([]);
      // The child's parent area: pending request, parental approval needed for the child's side, the adult already approved, no free name.
      const forChild = FriendRequestListResponse.parse(await child.call("friendRequestList", {})).items;
      expect(forChild).toHaveLength(1);
      expect(forChild[0]).toMatchObject({ requestId: redeemed.requestId, via: "code", side: "from", mineApproved: false, theirApproved: true, needsParent: true });
      expect(forChild[0]!.other).not.toHaveProperty("nickText");
      expect(forChild[0]!.other.nick).toEqual({ adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" });
      const forAdult = FriendRequestListResponse.parse(await adult.call("friendRequestList", {})).items;
      expect(forAdult[0]).toMatchObject({ side: "to", mineApproved: true, theirApproved: false, needsParent: false });
      expect(FriendResolveResponse.parse(await resolve(child, redeemed.requestId, true))).toEqual({ state: "active" });
      expect(FriendRequestListResponse.parse(await child.call("friendRequestList", {})).items).toEqual([]);
      // Friend list cards: the child does not see the adult's free name, the adult sees the child's card.
      const childSees = FriendListResponse.parse(await child.call("friendList", {})).items;
      expect(childSees).toHaveLength(1);
      expect(childSees[0]!.card).not.toHaveProperty("nickText");
      expect(FriendListResponse.parse(await adult.call("friendList", {})).items.map((f) => f.friendId)).toEqual([child.playerId]);
      // An adult leaves stickers on a child's island ONLY from the preset set.
      const left = StickerLeaveResponse.parse(await adult.call("stickerLeave", { hostId: child.playerId, sticker: 2, cell: 3 }));
      expect(await child.guest.inbox(child.playerId)).toEqual([{ id: left.id, sticker: 2 }]);
      await expectFail(adult.call("stickerLeave", { hostId: child.playerId, sticker: 8, cell: 0 }), "invalid-argument", "bad_sticker");
      await expectFail(adult.guest.call("stickerLeave", { requestId: requestId("st"), hostId: child.playerId, sticker: 1, cell: 0, text: "merhaba" }), "invalid-argument", "bad_request");
    });

    it("SOC-W20: 13-17: yerel izin yaşının altında ebeveyn onayı şart (TR 18), üstünde kendi onayı yeter (US 13); ebeveyn izni olmadan arkadaşlık başlamaz", async () => {
      const h = await make();
      // TR (threshold 18): a 16_17 profile needs parental permission; it cannot start a friendship before the VPC result arrives.
      const trTeen = await onboard(h, { consent: null, profile: { ageBand: "16_17", country: "TR" } });
      expect(await trTeen.call("consentRequest", { playerId: trTeen.playerId, features: { friendsVisit: true } })).toMatchObject({ state: "pending_verification" });
      await expectFail(trTeen.call("pairingCreate", {}), "permission-denied", "consent_required");
      await expectFail(trTeen.call("friendRequestList", {}), "permission-denied", "consent_required");
      // US (threshold 13): a 16_17 profile grants its own consent and befriends an adult with its own approval.
      const usTeen = await onboard(h, { consent: null, profile: { ageBand: "16_17", country: "US" } });
      expect(await usTeen.call("consentRequest", { playerId: usTeen.playerId, features: { friendsVisit: true } })).toEqual({ state: "granted" });
      const adult = await onboard(h, { profile: { ageBand: "adult" } });
      const { requestId: rid } = await pair(adult, usTeen);
      expect(FriendRequestListResponse.parse(await usTeen.call("friendRequestList", {})).items[0]).toMatchObject({ needsParent: false });
      expect(FriendRequestListResponse.parse(await adult.call("friendRequestList", {})).items[0]).toMatchObject({ needsParent: false });
      expect(FriendResolveResponse.parse(await resolve(usTeen, rid, true))).toEqual({ state: "pending_parent" });
      expect(FriendResolveResponse.parse(await resolve(adult, rid, true))).toEqual({ state: "active" });
      // For a TR teen unlocked by parental permission (VPC), the request list has `needsParent: true`.
      const trVerified = await onboard(h, { profile: { ageBand: "16_17", country: "TR" } });
      const peer = await onboard(h);
      await pair(peer, trVerified);
      expect(FriendRequestListResponse.parse(await trVerified.call("friendRequestList", {})).items[0]).toMatchObject({ needsParent: true });
    });

    it("SOC-W21: ebeveyn alanı listeleri: bekleyen istek (karşı kart), arkadaşlar (kartlı), engellenenler (kartlı); engel kaldırılır, arkadaşlık geri gelmez", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      expect(FriendRequestListResponse.parse(await a.call("friendRequestList", {})).items).toEqual([]);
      const { requestId } = await pair(a, b);
      const pending = FriendRequestListResponse.parse(await b.call("friendRequestList", {})).items;
      expect(pending).toHaveLength(1);
      expect(pending[0]).toMatchObject({ requestId, via: "qr", side: "from", mineApproved: false, theirApproved: false, needsParent: true });
      expect(pending[0]!.expiresAt).toBeGreaterThan(0);
      expect(pending[0]!.other.nick).toEqual({ adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" });
      // A third account cannot see the requests.
      const c = await onboard(h);
      expect(FriendRequestListResponse.parse(await c.call("friendRequestList", {})).items).toEqual([]);
      await resolve(a, requestId, true);
      await resolve(b, requestId, true);
      const friends = FriendListResponse.parse(await a.call("friendList", {})).items;
      expect(friends.map((f) => f.friendId)).toEqual([b.playerId]);
      expect(friends[0]).toMatchObject({ addedVia: "qr" });
      expect(friends[0]!.card?.emblem).toEqual([1, 2, 3]);
      // Block: the friendship drops and the card shows in the block list; unblocking empties the list but the friendship does not come back.
      await a.call("friendBlock", { friendId: b.playerId });
      expect(FriendListResponse.parse(await a.call("friendList", {})).items).toEqual([]);
      const blocked = BlockListResponse.parse(await a.call("blockList", {})).items;
      expect(blocked).toHaveLength(1);
      expect(blocked[0]).toMatchObject({ playerId: b.playerId });
      expect(blocked[0]!.card?.nick).toEqual({ adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" });
      // Re-pairing is closed while blocked; it opens after unblocking.
      const code = ParentCodeCreateResponse.parse(await a.call("parentCodeCreate", {})).code;
      await expectFail(b.call("parentCodeRedeem", { code }), "failed-precondition", "code_invalid");
      expect(EmptyResponse.parse(await a.call("blockRemove", { playerId: b.playerId }))).toEqual({});
      expect(BlockListResponse.parse(await a.call("blockList", {})).items).toEqual([]);
      expect(await friendIds(a)).toEqual([]);
      const code2 = ParentCodeCreateResponse.parse(await a.call("parentCodeCreate", {})).code;
      ParentCodeRedeemResponse.parse(await b.call("parentCodeRedeem", { code: code2 }));
      // Cannot remove someone else's block; a malformed payload is rejected.
      await expectFail(a.call("blockRemove", {}), "invalid-argument", "bad_request");
      await expectFail(a.call("blockList", { x: 1 }), "invalid-argument", "bad_request");
    });

    it("SOC-W22: şikâyet ve engel çocuk için ebeveyn kapısı gerektirmez; hazır kategoriler (offensive, bothering) ve profil hedefi kabul edilir", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      await befriend(a, b);
      for (const category of ["offensive", "bothering"] as const) {
        expect(ReportResponse.parse(await b.call("report", { targetType: "profile", targetId: a.playerId, category })).id.length).toBeGreaterThan(0);
      }
      // The island target has the form `owner:version`; under 13 the note is not stored on the server (the request still succeeds).
      ReportResponse.parse(await b.call("report", { targetType: "island", targetId: `${a.playerId}:1`, category: "offensive", note: "kaba" }));
      expect(EmptyResponse.parse(await b.call("friendBlock", { friendId: a.playerId }))).toEqual({});
      expect(await friendIds(a)).toEqual([]);
    });
  });
}
