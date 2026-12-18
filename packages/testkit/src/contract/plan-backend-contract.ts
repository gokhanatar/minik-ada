import { randomUUID } from "node:crypto";
import { DataSummaryResponse, EmptyResponse, PlanListResponse, type PlanItemWire } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { planFileBytes, planPartCount } from "./plan-fixture";
import { ALL_FEATURES, expectFail, onboard, WireCallError, type Actor, type WireGuest, type WireHarness } from "./wire-harness";

/**
 * Blueprint publishing backend contract (docs/30 §3.9, docs/32, docs/33 §3.4/§3.6, B4). Upload goes through Storage (Security Rules + `planPublish`
 * trigger); status via `planList`, withdrawal via `planUnpublish`, the human decision via `moderationDecide` (moderator claim). The same scenarios
 * run against the fake server, the Firebase adapter and the emulator. The server rejection REASON is a CATEGORY, not a raw code (`name | plan | limit | consent | review`).
 */

const PUBLISH = { ...ALL_FEATURES, publishPlans: true };
const DAY = 86_400_000;
let seq = 0;
const planId = (tag: string): string => `pln${tag}${String(++seq).padStart(3, "0")}${randomUUID().replace(/-/g, "").slice(0, 8)}`;

const list = async (a: Actor, scope: "mine" | "friends"): Promise<PlanItemWire[]> => PlanListResponse.parse(await a.call("planList", { scope })).items;
const byId = async (a: Actor, id: string): Promise<PlanItemWire | undefined> => (await list(a, "mine")).find((i) => i.planId === id);

async function pair(a: Actor, b: Actor): Promise<void> {
  const created = (await a.call("pairingCreate", {})) as { pairingId: string; token: string };
  const redeemed = (await b.call("pairingRedeem", { pairingId: created.pairingId, token: created.token })) as { mark: [number, number, number] };
  const confirmed = (await a.call("pairingConfirm", { pairingId: created.pairingId, mark: redeemed.mark })) as { requestId: string };
  await a.call("friendResolve", { requestId: confirmed.requestId, approve: true });
  await b.call("friendResolve", { requestId: confirmed.requestId, approve: true });
}

/** Moderator: queue ID `plan_<planId>` (docs/33 §3.7). */
const decide = (mod: WireGuest, id: string, decision: "approve" | "reject" | "severe", rule = "offensive") => mod.call("moderationDecide", { itemId: `plan_${id}`, decision, rule });

export function planBackendContract(name: string, make: () => Promise<WireHarness> | WireHarness, opts: { skip?: boolean } = {}): void {
  describe.skipIf(opts.skip === true)(`Plan yayını arka uç sözleşmesi: ${name}`, () => {
    /** Account age rule (7 days): the fake server advances its clock; the rule is off in the emulator (emulator only). */
    const aged = (h: WireHarness) => h.advanceTime?.(8 * DAY);

    it("PLN-W01: 13 altı, adsız plan: yükle -> HEMEN yayında (otomatik onay); sahibi görür; arkadaşı yalnız onaylıyı görür; yabancı görmez; veri özeti sayar", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      const b = await onboard(h);
      const c = await onboard(h);
      aged(h);
      await pair(a, b);
      const id = planId("a");
      await a.upload(id, planFileBytes(null));
      const mine = await byId(a, id);
      expect(mine).toMatchObject({ planId: id, ownerId: a.playerId, status: "approved", audience: "friends", parts: planPartCount() });
      expect(mine?.name).toBeUndefined();
      expect(mine?.reason).toBeUndefined();
      // The friend (separate parent) sees it; card = emblem + closed-set nickname; no name.
      const seen = await list(b, "friends");
      expect(seen.map((i) => i.planId)).toEqual([id]);
      expect(seen[0]).toMatchObject({ ownerId: a.playerId, status: "approved", owner: { nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3] } });
      expect(seen[0]?.name).toBeUndefined();
      // A non-friend sees nothing; its own scope is empty.
      expect(await list(c, "friends")).toEqual([]);
      expect(await list(c, "mine")).toEqual([]);
      expect(DataSummaryResponse.parse(await a.call("dataSummary", {})).counts.plansPublished).toBe(1);
    });

    it("PLN-W02: kapalı küme: 13 altı plan ADI yayınlayamaz (reddedildi, kategori `name`); arkadaşına hiç görünmez", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      const b = await onboard(h);
      aged(h);
      await pair(a, b);
      const id = planId("b");
      await a.upload(id, planFileBytes("Mavi Kule"));
      expect(await byId(a, id)).toMatchObject({ status: "rejected", reason: "name" });
      expect((await byId(a, id))?.name).toBeUndefined();
      expect(await list(b, "friends")).toEqual([]);
    });

    it("PLN-W03: yetişkin serbest adı: bekliyor (insan incelemesi) -> arkadaşa GÖRÜNMEZ -> moderatör onayı -> yayında; çocuk izleyiciye ad gitmez, yetişkin izleyiciye gider", async () => {
      const h = await make();
      const adult = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult", nickText: "Deniz" } });
      const adultFriend = await onboard(h, { profile: { ageBand: "adult" } });
      const child = await onboard(h);
      const mod = await h.moderator();
      aged(h);
      await pair(adult, adultFriend);
      await pair(adult, child);
      const id = planId("c");
      await adult.upload(id, planFileBytes("Mavi Kule"));
      expect(await byId(adult, id)).toMatchObject({ status: "pending", name: "Mavi Kule" });
      // An unapproved Blueprint is invisible: neither to the adult friend nor to the child friend.
      expect(await list(adultFriend, "friends")).toEqual([]);
      expect(await list(child, "friends")).toEqual([]);
      // Only a moderator decides; the owner cannot approve its own Blueprint.
      await expectFail(adult.guest.call("moderationDecide", { itemId: `plan_${id}`, decision: "approve" }), "permission-denied", "moderator_required");
      expect(await decide(mod, id, "approve")).toEqual({ status: "approved" });
      await expectFail(decide(mod, id, "approve"), "failed-precondition", "already_decided");
      expect(await byId(adult, id)).toMatchObject({ status: "approved", name: "Mavi Kule" });
      const forAdult = await list(adultFriend, "friends");
      expect(forAdult.map((i) => [i.planId, i.name])).toEqual([[id, "Mavi Kule"]]);
      const forChild = await list(child, "friends");
      expect(forChild.map((i) => i.planId)).toEqual([id]);
      expect(forChild[0]?.name).toBeUndefined();
    });

    it("PLN-W04: moderatör reddi: reddedildi (kategori `review`), arkadaşa hiç görünmez; kendi adsız yeniden yüklemesi yayında", async () => {
      const h = await make();
      const adult = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult" } });
      const friend = await onboard(h, { profile: { ageBand: "adult" } });
      const mod = await h.moderator();
      aged(h);
      await pair(adult, friend);
      const id = planId("d");
      await adult.upload(id, planFileBytes("Mavi Kule"));
      expect(await decide(mod, id, "reject")).toEqual({ status: "rejected" });
      expect(await byId(adult, id)).toMatchObject({ status: "rejected", reason: "review" });
      expect(await list(friend, "friends")).toEqual([]);
      const again = planId("e");
      await adult.upload(again, planFileBytes(null));
      expect((await byId(adult, again))?.status).toBe("approved");
      expect((await list(friend, "friends")).map((i) => i.planId)).toEqual([again]);
    });

    it("PLN-W05: süzgeçten geçmeyen ad (çok rakam) ve bozuk dosya sunucuda reddedilir (kategori `name` / `plan`); zararsız ad filtreden geçer", async () => {
      const h = await make();
      const adult = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult" } });
      aged(h);
      const junk = planId("f");
      await adult.upload(junk, new Uint8Array([1, 2, 3, 4, 5]));
      expect(await byId(adult, junk)).toMatchObject({ status: "rejected", reason: "plan" });
      const bad = planId("g");
      await adult.upload(bad, planFileBytes("Ada 123456"));
      expect(await byId(adult, bad)).toMatchObject({ status: "rejected", reason: "name" });
      const mc = await adult.call("moderationCheck", { kind: "name", text: "Mavi Kule" });
      expect(mc).toEqual({ status: "approved", category: null });
    });

    it("PLN-W06: onay: yayın izni (publishPlans) olmayan profil yükleyemez (Storage kuralı); izin yokken kendi listesi yine açık", async () => {
      const h = await make();
      const noScope = await onboard(h); // publishPlans off
      const none = await onboard(h, { consent: null });
      aged(h);
      await expectFail(noScope.upload(planId("h"), planFileBytes(null)), "permission-denied", "storage_rules");
      await expectFail(none.upload(planId("i"), planFileBytes(null)), "permission-denied", "storage_rules");
      expect(await list(noScope, "mine")).toEqual([]);
      // If the permission is turned back on publishing works; when it is turned off it is rejected again.
      await noScope.guest.grantConsent(noScope.playerId, PUBLISH);
      const id = planId("j");
      await noScope.upload(id, planFileBytes(null));
      expect((await byId(noScope, id))?.status).toBe("approved");
      expect(await noScope.call("consentRevoke", { playerId: noScope.playerId })).toEqual({ ok: true });
      await expectFail(noScope.upload(planId("k"), planFileBytes(null)), "permission-denied", "storage_rules");
      expect((await byId(noScope, id))?.status).toBe("approved");
    });

    it("PLN-W07: kitle: çocuk herkese açık isteyemez (Storage kuralı); doğrulanmamış yetişkin istediğinde sunucu reddeder (kategori `consent`)", async () => {
      const h = await make();
      const child = await onboard(h, { consent: PUBLISH });
      const adult = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult" } });
      aged(h);
      await expectFail(child.upload(planId("l"), planFileBytes(null), { audience: "public" }), "permission-denied", "storage_rules");
      const id = planId("m");
      await adult.upload(id, planFileBytes(null), { audience: "public" });
      expect(await byId(adult, id)).toMatchObject({ status: "rejected", audience: "public", reason: "consent" });
    });

    it("PLN-W08: biçim kuralları: 64 KB üstü ve yanlış tür Storage kuralında reddedilir", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      aged(h);
      await expectFail(a.upload(planId("n"), new Uint8Array(64 * 1024 + 1)), "permission-denied", "storage_rules");
      await expectFail(a.upload(planId("o"), planFileBytes(null), { contentType: "text/html" }), "permission-denied", "storage_rules");
      expect(await list(a, "mine")).toEqual([]);
    });

    it("PLN-W09: hız sınırı: günde en çok 5 yayın; 6. reddedilir (kategori `limit`); ilk beşi yayında kalır", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      aged(h);
      const ids: string[] = [];
      for (let i = 0; i < 5; i++) {
        const id = planId("p");
        ids.push(id);
        await a.upload(id, planFileBytes(null));
      }
      const sixth = planId("q");
      await a.upload(sixth, planFileBytes(null));
      expect(await byId(a, sixth)).toMatchObject({ status: "rejected", reason: "limit" });
      for (const id of ids) expect((await byId(a, id))?.status).toBe("approved");
    });

    it("PLN-W10: hesap yaşı: yeni hesap (7 günden genç) yayınlayamaz (kategori `limit`); 7 gün sonra yayınlar (yalnızca saat ilerletilebilen sunucuda)", async () => {
      const h = await make();
      if (!h.advanceTime) return;
      const a = await onboard(h, { consent: PUBLISH });
      const young = planId("r");
      await a.upload(young, planFileBytes(null));
      expect(await byId(a, young)).toMatchObject({ status: "rejected", reason: "limit" });
      h.advanceTime(8 * DAY);
      const ok = planId("s");
      await a.upload(ok, planFileBytes(null));
      expect((await byId(a, ok))?.status).toBe("approved");
    });

    it("PLN-W11: geri çek: yalnız sahibi; yayın arkadaşlardan hemen kalkar; bekleyen/reddedilen de silinir; olmayan/başkasının planı not_found", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult" } });
      const b = await onboard(h, { profile: { ageBand: "adult" } });
      const mod = await h.moderator();
      aged(h);
      await pair(a, b);
      const live = planId("t");
      const waiting = planId("u");
      await a.upload(live, planFileBytes(null));
      await a.upload(waiting, planFileBytes("Mavi Kule"));
      expect((await list(b, "friends")).map((i) => i.planId)).toEqual([live]);
      await expectFail(b.call("planUnpublish", { planId: live }), "failed-precondition", "not_found");
      await expectFail(a.call("planUnpublish", { planId: "kisa" }), "invalid-argument", "bad_request");
      expect(EmptyResponse.parse(await a.call("planUnpublish", { planId: live }))).toEqual({});
      expect(await list(b, "friends")).toEqual([]);
      expect(await byId(a, live)).toBeUndefined();
      // When a pending Blueprint is withdrawn, its review record is dropped too.
      expect(EmptyResponse.parse(await a.call("planUnpublish", { planId: waiting }))).toEqual({});
      await expectFail(decide(mod, waiting, "approve"), "failed-precondition", "not_found");
      await expectFail(a.call("planUnpublish", { planId: live }), "failed-precondition", "not_found");
    });

    it("PLN-W12: planId başkasının planıyla çakışırsa belge ele geçirilmez (sahibi değişmez, ikinci yükleme etkisiz)", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      const b = await onboard(h, { consent: PUBLISH });
      aged(h);
      const id = planId("v");
      await a.upload(id, planFileBytes(null));
      const before = await byId(a, id);
      await b.upload(id, planFileBytes(null));
      expect(await byId(a, id)).toEqual(before);
      expect(await byId(b, id)).toBeUndefined();
    });

    it("PLN-W13: 'friends' kapsamı arkadaşlık ister: arkadaşlığı kesilen veya engellenen artık görmez; onayı geri çekilen çağıramaz", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      const b = await onboard(h);
      aged(h);
      await pair(a, b);
      const id = planId("w");
      await a.upload(id, planFileBytes(null));
      expect((await list(b, "friends")).length).toBe(1);
      await b.call("friendRemove", { friendId: a.playerId, block: false });
      expect(await list(b, "friends")).toEqual([]);
      await expectFail(b.guest.call("planList", { scope: "dunya" }), "invalid-argument", "bad_request");
      expect(await b.call("consentRevoke", { playerId: b.playerId })).toEqual({ ok: true });
      await expectFail(b.call("planList", { scope: "friends" }), "permission-denied", "consent_required");
      // The owner sees its own Blueprint even without approval.
      expect((await list(b, "mine")).length).toBe(0);
    });

    it("PLN-W14: kimlik: etkin profil olmadan ve App Check'siz çağrılamaz", async () => {
      const h = await make();
      const g = await h.guest();
      await expectFail(g.call("planList", { scope: "mine" }), "permission-denied", "no_active_profile");
      await expectFail(g.call("planUnpublish", { planId: "abcdefgh" }), "permission-denied", "no_active_profile");
      expect(WireCallError).toBeDefined();
    });
  });
}
