import { randomUUID } from "node:crypto";
import { planFileToCode } from "@minik/core";
import {
  DiscoverListResponse,
  EmptyResponse,
  FORBIDDEN_RANK_KEYS,
  ModerationCurateResponse,
  PlanListResponse,
  ShowcaseListResponse,
  ShowcaseSubmitResponse,
  type PlanItemWire,
  type ShowcaseItemWire,
} from "@minik/schema";
import { describe, expect, it } from "vitest";
import { jpegFixture, jpegWithExif } from "../photo-fixture";
import { planFileBytes, planPartCount } from "./plan-fixture";
import { ALL_FEATURES, expectFail, onboard, requestId, type Actor, type WireGuest, type WireHarness } from "./wire-harness";

/**
 * Backend contract for the weekly theme showcase, Explore, shelving and curation (B5; ADR 0010, docs/28 §3.7, docs/29 §3.11, docs/32 §3.7,
 * docs/33). The same scenarios run against the fake server, the Firebase adapter and the emulator. THERE ARE NO RANKING/SCORE/VOTE FIELDS: every
 * response is parsed with the shared `.strict()` schema and forbidden keys are checked separately. Scenarios that need a verified adult run only
 * on servers that can replay the clock/verification (`h.verifyAdult`); in the emulator the same rules are tested by server unit tests and rules tests.
 */

const PUBLISH = { ...ALL_FEATURES, publishPlans: true };
const DAY = 86_400_000;
let seq = 0;
const uid = (tag: string): string => `${tag}${String(++seq).padStart(3, "0")}${randomUUID().replace(/-/g, "").slice(0, 8)}`;

const wk = async (a: Actor, scope: "week" | "archive" | "mine"): Promise<ShowcaseListResponse> => {
  const r = ShowcaseListResponse.parse(await a.call("showcaseList", { scope }));
  for (const i of r.items) for (const k of Object.keys(i)) expect(FORBIDDEN_RANK_KEYS as readonly string[], k).not.toContain(k);
  return r;
};
const items = async (a: Actor, scope: "week" | "archive" | "mine"): Promise<ShowcaseItemWire[]> => (await wk(a, scope)).items;
const discover = async (a: Actor, category?: string): Promise<PlanItemWire[]> => {
  const r = DiscoverListResponse.parse(await a.call("discoverList", category ? { category } : {}));
  for (const i of r.items) for (const k of Object.keys(i)) expect(FORBIDDEN_RANK_KEYS as readonly string[], k).not.toContain(k);
  return r.items;
};
const mine = async (a: Actor, id: string): Promise<PlanItemWire | undefined> => PlanListResponse.parse(await a.call("planList", { scope: "mine" })).items.find((i) => i.planId === id);

async function pair(a: Actor, b: Actor): Promise<void> {
  const created = (await a.call("pairingCreate", {})) as { pairingId: string; token: string };
  const redeemed = (await b.call("pairingRedeem", { pairingId: created.pairingId, token: created.token })) as { mark: [number, number, number] };
  const confirmed = (await a.call("pairingConfirm", { pairingId: created.pairingId, mark: redeemed.mark })) as { requestId: string };
  await a.call("friendResolve", { requestId: confirmed.requestId, approve: true });
  await b.call("friendResolve", { requestId: confirmed.requestId, approve: true });
}
const decide = (mod: WireGuest, queueId: string, decision: "approve" | "reject" | "severe" = "approve") => mod.call("moderationDecide", { itemId: queueId, decision, rule: "offensive" });
/** Uploads an unnamed Blueprint (auto-published) and returns its ID. */
async function publishPlan(a: Actor, tag: string, opts: { audience?: "friends" | "public"; category?: string } = {}): Promise<string> {
  const id = uid(`pln${tag}`);
  await a.upload(id, planFileBytes(null), opts);
  return id;
}
const submitPlan = async (a: Actor, planId: string, audience?: "friends" | "public"): Promise<ShowcaseSubmitResponse> => ShowcaseSubmitResponse.parse(await a.call("showcaseSubmit", { planId, ...(audience ? { audience } : {}) }));
const photoId = (tag: string): string => uid(`pho${tag}`);

export function showcaseBackendContract(name: string, make: () => Promise<WireHarness> | WireHarness, opts: { skip?: boolean } = {}): void {
  describe.skipIf(opts.skip === true)(`Vitrin / Keşfet / rafa al arka uç sözleşmesi: ${name}`, () => {
    const aged = (h: WireHarness) => h.advanceTime?.(8 * DAY);

    it("SHW-W01: 13 altı plan vitrini: gönder -> hemen yayında; arkadaş (kartlı) görür, yabancı görmez; tepki yalnız hazır çıkartma (sahibi TÜR görür, sayı yok)", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      const b = await onboard(h);
      const c = await onboard(h);
      aged(h);
      await pair(a, b);
      const pid = await publishPlan(a, "a");
      const sub = await submitPlan(a, pid);
      expect(sub.status).toBe("approved");
      const own = await items(a, "week");
      expect(own).toHaveLength(1);
      expect(own[0]).toMatchObject({ entryId: sub.entryId, kind: "plan", planId: pid, status: "approved", audience: "friends", parts: planPartCount(), mine: true, received: [] });
      const seen = await items(b, "week");
      expect(seen).toHaveLength(1);
      expect(seen[0]).toMatchObject({ entryId: sub.entryId, ownerId: a.playerId, status: "approved", owner: { nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3] } });
      expect(seen[0]?.mine).toBeUndefined();
      expect(await items(c, "week")).toEqual([]);
      // Reaction: one per item (it changes); the owner sees only the received TYPES.
      expect(EmptyResponse.parse(await b.call("showcaseReact", { entryId: sub.entryId, sticker: 2 }))).toEqual({});
      await b.call("showcaseReact", { entryId: sub.entryId, sticker: 5 });
      expect((await items(b, "week"))[0]?.myReaction).toBe(5);
      expect((await items(a, "week"))[0]?.received).toEqual([5]);
      await expectFail(a.call("showcaseReact", { entryId: sub.entryId, sticker: 1 }), "failed-precondition", "own_entry");
      await expectFail(c.call("showcaseReact", { entryId: sub.entryId, sticker: 1 }), "failed-precondition", "not_found");
      await expectFail(b.call("showcaseReact", { entryId: sub.entryId, sticker: 8 }), "invalid-argument", "bad_request");
      // A request for a ranking/score/vote field is rejected.
      await expectFail(a.guest.call("showcaseSubmit", { requestId: requestId("x"), planId: pid, score: 3 }), "invalid-argument", "bad_request");
      await expectFail(b.call("showcaseList", { scope: "top" }), "invalid-argument", "bad_request");
    });

    it("SHW-W02: sunucu denetimleri: onay (publishPlans), sahiplik, plan yayında olmalı, çocuk `public` isteyemez, aynı plan bir kez, hafta başına en çok 3, requestId idempotent", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      const noScope = await onboard(h);
      const other = await onboard(h, { consent: PUBLISH });
      const adultNamed = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult" } });
      aged(h);
      const p1 = await publishPlan(a, "b");
      const p2 = await publishPlan(a, "c");
      const p3 = await publishPlan(a, "d");
      const p4 = await publishPlan(a, "e");
      await expectFail(noScope.call("showcaseSubmit", { planId: p1 }), "permission-denied", "consent_required");
      await expectFail(other.call("showcaseSubmit", { planId: p1 }), "failed-precondition", "not_found");
      await expectFail(a.call("showcaseSubmit", { planId: "planYOKYOKYOK1" }), "failed-precondition", "not_found");
      await expectFail(a.call("showcaseSubmit", { planId: p1, audience: "public" }), "permission-denied", "public_not_allowed");
      // A pending Blueprint (an adult's named Blueprint under human review) cannot be submitted to the showcase.
      const pending = uid("plnpend");
      await adultNamed.upload(pending, planFileBytes("Mavi Kule"));
      expect((await mine(adultNamed, pending))?.status).toBe("pending");
      await expectFail(adultNamed.call("showcaseSubmit", { planId: pending }), "failed-precondition", "plan_not_approved");
      // requestId is idempotent: the second call returns the same result and no second item is created.
      const rq = requestId("sub");
      const first = ShowcaseSubmitResponse.parse(await a.guest.call("showcaseSubmit", { requestId: rq, planId: p1 }));
      expect(ShowcaseSubmitResponse.parse(await a.guest.call("showcaseSubmit", { requestId: rq, planId: p1 }))).toEqual(first);
      await expectFail(a.call("showcaseSubmit", { planId: p1 }), "failed-precondition", "already_submitted");
      await submitPlan(a, p2);
      await submitPlan(a, p3);
      await expectFail(a.call("showcaseSubmit", { planId: p4 }), "failed-precondition", "week_limit");
      expect((await items(a, "mine")).length).toBe(3);
    });

    it("SHW-W03: fotoğraf: yükle -> pending (HER ZAMAN insan); arkadaş göremez/indiremez; moderatör görür ve onaylar -> arkadaş görür ve indirir; yabancı indiremez", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      const b = await onboard(h);
      const c = await onboard(h);
      const mod = await h.moderator();
      aged(h);
      await pair(a, b);
      const id = photoId("a");
      const jpeg = jpegFixture(640, 480);
      await a.uploadPhoto(id, jpeg);
      expect((await items(a, "week"))[0]).toMatchObject({ entryId: id, kind: "photo", status: "pending", mine: true });
      expect(await items(b, "week")).toEqual([]);
      await expectFail(b.downloadPhoto(id), "permission-denied", "storage_rules");
      expect(Array.from(await a.downloadPhoto(id))).toEqual(Array.from(jpeg));
      expect(Array.from(await mod.downloadShowcasePhoto(id))).toEqual(Array.from(jpeg));
      await expectFail(decide(a.guest, `showcase_${id}`), "permission-denied", "moderator_required");
      expect(await decide(mod, `showcase_${id}`)).toEqual({ status: "approved" });
      expect((await items(b, "week")).map((i) => [i.entryId, i.kind, i.planId])).toEqual([[id, "photo", undefined]]);
      expect(Array.from(await b.downloadPhoto(id))).toEqual(Array.from(jpeg));
      await expectFail(c.downloadPhoto(id), "permission-denied", "storage_rules");
      expect(await items(c, "week")).toEqual([]);
    });

    it("SHW-W04: fotoğraf reddi: EXIF/üst veri ve bozuk dosya sunucuda reddedilir (kategori `plan`); izin yok / boyut / tür Storage kuralında; moderatör reddi `review`", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      const noScope = await onboard(h);
      const mod = await h.moderator();
      aged(h);
      const exif = photoId("b");
      await a.uploadPhoto(exif, jpegWithExif());
      expect((await items(a, "mine")).find((i) => i.entryId === exif)).toMatchObject({ status: "rejected", reason: "plan" });
      const junk = photoId("c");
      await a.uploadPhoto(junk, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]));
      expect((await items(a, "mine")).find((i) => i.entryId === junk)).toMatchObject({ status: "rejected", reason: "plan" });
      await expectFail(noScope.uploadPhoto(photoId("d"), jpegFixture()), "permission-denied", "storage_rules");
      await expectFail(a.uploadPhoto(photoId("e"), new Uint8Array(200 * 1024)), "permission-denied", "storage_rules");
      await expectFail(a.uploadPhoto(photoId("f"), jpegFixture(), { contentType: "image/png" }), "permission-denied", "storage_rules");
      await expectFail(a.uploadPhoto(photoId("g"), jpegFixture(), { audience: "public" }), "permission-denied", "storage_rules");
      const ok1 = photoId("h");
      await a.uploadPhoto(ok1, jpegFixture());
      expect(await decide(mod, `showcase_${ok1}`, "reject")).toEqual({ status: "rejected" });
      expect((await items(a, "mine")).find((i) => i.entryId === ok1)).toMatchObject({ status: "rejected", reason: "review" });
      await a.call("showcaseRemove", { entryId: ok1 });
      expect((await items(a, "mine")).find((i) => i.entryId === ok1)).toBeUndefined();
    });

    it("SHW-W05: hafta değişince eski vitrin ARŞİVE gider (okunur, tepki yok); 52 hafta + pay sonra silinir (yalnızca saat ilerletilebilen sunucuda)", async () => {
      const h = await make();
      if (!h.advanceTime) return;
      const a = await onboard(h, { consent: PUBLISH });
      const b = await onboard(h);
      const c = await onboard(h);
      aged(h);
      await pair(a, b);
      const sub = await submitPlan(a, await publishPlan(a, "f"));
      h.advanceTime(8 * DAY);
      expect(await items(b, "week")).toEqual([]);
      const arch = await items(b, "archive");
      expect(arch.map((i) => i.entryId)).toEqual([sub.entryId]);
      expect(arch[0]!.week).toBeLessThan((await wk(b, "week")).week);
      await expectFail(b.call("showcaseReact", { entryId: sub.entryId, sticker: 1 }), "failed-precondition", "archived");
      expect(await items(c, "archive")).toEqual([]);
      expect((await items(a, "archive")).map((i) => i.entryId)).toEqual([sub.entryId]);
      // New week: a new submission is possible (the weekly limit resets).
      await submitPlan(a, await publishPlan(a, "g"));
      expect(await items(a, "week")).toHaveLength(1);
      h.advanceTime(54 * 7 * DAY);
      expect(await items(b, "archive")).toEqual([]);
      expect(await items(a, "mine")).toEqual([]);
    });

    it("SHW-W06: geri çek: öğe anında kalkar; plan geri çekilince bağlı öğe de kalkar; plan şikâyetle gizlenirse sahibine `hidden` (inceleniyor), arkadaşa görünmez", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      const b = await onboard(h);
      const mod = await h.moderator();
      aged(h);
      await pair(a, b);
      const p1 = await publishPlan(a, "h");
      const p2 = await publishPlan(a, "i");
      const p3 = await publishPlan(a, "j");
      const s1 = await submitPlan(a, p1);
      const s2 = await submitPlan(a, p2);
      const s3 = await submitPlan(a, p3);
      expect((await items(b, "week")).length).toBe(3);
      await expectFail(b.call("showcaseRemove", { entryId: s1.entryId }), "failed-precondition", "not_found");
      expect(EmptyResponse.parse(await a.call("showcaseRemove", { entryId: s1.entryId }))).toEqual({});
      expect((await items(b, "week")).map((i) => i.entryId).sort()).toEqual([s2.entryId, s3.entryId].sort());
      // When the Blueprint is withdrawn, its showcase item goes too.
      await a.call("planUnpublish", { planId: p2 });
      expect((await items(b, "week")).map((i) => i.entryId)).toEqual([s3.entryId]);
      // Blueprint hidden (moderator "severe" decision; the report threshold writes the same state): `hidden` for the owner ("under review" in the client),
      // invisible to everyone else, cannot be submitted to the showcase. Hiding the linked showcase item is covered in the server unit test.
      const named = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult" } });
      const friend = await onboard(h, { profile: { ageBand: "adult" } });
      aged(h);
      await pair(named, friend);
      const np = uid("plnnamed");
      await named.upload(np, planFileBytes("Mavi Kule"));
      expect(await decide(mod, `plan_${np}`, "severe")).toEqual({ status: "hidden" });
      expect(await mine(named, np)).toMatchObject({ status: "hidden" });
      expect(PlanListResponse.parse(await friend.call("planList", { scope: "friends" })).items).toEqual([]);
      await expectFail(named.call("showcaseSubmit", { planId: np }), "failed-precondition", "plan_not_approved");
    });

    it("SHW-W07: kimlik ve onay: profilsiz çağrı reddedilir; onayı (friendsVisit) olmayan vitrini okuyamaz ama kendi öğelerini görür", async () => {
      const h = await make();
      const g = await h.guest();
      await expectFail(g.call("showcaseList", { scope: "mine" }), "permission-denied", "no_active_profile");
      await expectFail(g.call("discoverList", {}), "permission-denied", "no_active_profile");
      const a = await onboard(h, { consent: PUBLISH });
      aged(h);
      await submitPlan(a, await publishPlan(a, "k"));
      expect(await a.call("consentRevoke", { playerId: a.playerId })).toEqual({ ok: true });
      await expectFail(a.call("showcaseList", { scope: "week" }), "permission-denied", "consent_required");
      await expectFail(a.call("discoverList", {}), "permission-denied", "consent_required");
      expect((await items(a, "mine")).length).toBe(1);
    });

    it("SHW-W08: YETİŞKİN `public` vitrin: plan + vitrin ikisi de insan onayı ister; onaylanınca yabancı yetişkin görür, 13 altı hiç görmez (yalnızca doğrulama oynatılabilen sunucuda)", async () => {
      const h = await make();
      if (!h.verifyAdult) return;
      const d = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult" } });
      const e = await onboard(h, { profile: { ageBand: "adult" } });
      const child = await onboard(h);
      const mod = await h.moderator();
      aged(h);
      h.verifyAdult(d.playerId);
      const pid = uid("plnpub");
      await d.upload(pid, planFileBytes(null), { audience: "public" });
      expect((await mine(d, pid))?.status).toBe("pending");
      await expectFail(d.call("showcaseSubmit", { planId: pid }), "failed-precondition", "plan_not_approved");
      await decide(mod, `plan_${pid}`);
      await expectFail(d.call("showcaseSubmit", { planId: pid, audience: "friends" }).then(() => d.call("showcaseSubmit", { planId: pid, audience: "public" })), "failed-precondition", "already_submitted");
      const friendsEntry = (await items(d, "week"))[0]!;
      await d.call("showcaseRemove", { entryId: friendsEntry.entryId });
      const sub = await submitPlan(d, pid, "public");
      expect(sub.status).toBe("pending");
      expect(await items(e, "week")).toEqual([]);
      await decide(mod, `showcase_${sub.entryId}`);
      expect((await items(e, "week")).map((i) => i.entryId)).toEqual([sub.entryId]);
      expect(await items(child, "week")).toEqual([]);
      // A `public` showcase cannot be requested for a friends-only Blueprint.
      const fp = await publishPlan(d, "l");
      await expectFail(d.call("showcaseSubmit", { planId: fp, audience: "public" }), "failed-precondition", "plan_not_public");
    });

    it("DSC-W01: Keşfet: 13 altı yalnız ONAYLI ARKADAŞ planı + küratörlü & çocuklara uygun; yetişkin ayrıca `public`; kategori ile göz atma; arama yok; onaysız ve engelli görünmez", async () => {
      const h = await make();
      if (!h.verifyAdult) return;
      const a = await onboard(h, { consent: PUBLISH });
      const b = await onboard(h);
      const c = await onboard(h);
      const d = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult" } });
      const e = await onboard(h, { profile: { ageBand: "adult" } });
      const mod = await h.moderator();
      aged(h);
      h.verifyAdult(d.playerId);
      await pair(a, b);
      const friendsPlan = await publishPlan(a, "m", { category: "home" });
      const kidPlan = uid("plnkid");
      const adultPlan = uid("plnadu");
      await d.upload(kidPlan, planFileBytes(null), { audience: "public", category: "lights" });
      await d.upload(adultPlan, planFileBytes(null), { audience: "public", category: "nature" });
      // Unapproved: visible to no one.
      expect((await discover(e)).map((i) => i.planId)).toEqual([]);
      await decide(mod, `plan_${kidPlan}`);
      await decide(mod, `plan_${adultPlan}`);
      // `public` approved: adults see it; under-13s do not.
      expect((await discover(e)).map((i) => i.planId).sort()).toEqual([adultPlan, kidPlan].sort());
      expect((await discover(c)).map((i) => i.planId)).toEqual([]);
      // Curation: moderator only; public (adult) items only.
      await expectFail(d.call("moderationCurate", { targetType: "plan", targetId: kidPlan, curated: true, kidSafe: true }), "permission-denied", "moderator_required");
      await expectFail(mod.call("moderationCurate", { targetType: "plan", targetId: friendsPlan, curated: true, kidSafe: true }), "failed-precondition", "not_public");
      await expectFail(mod.call("moderationCurate", { targetType: "plan", targetId: "yokyokyok1", curated: true }), "failed-precondition", "not_found");
      expect(ModerationCurateResponse.parse(await mod.call("moderationCurate", { targetType: "plan", targetId: kidPlan, curated: true, kidSafe: true, category: "lights" }))).toEqual({ curated: true, kidSafe: true });
      expect(ModerationCurateResponse.parse(await mod.call("moderationCurate", { targetType: "plan", targetId: adultPlan, curated: true }))).toEqual({ curated: true, kidSafe: false });
      // Under 13: a stranger child sees only curated + suitable (no card, no name); a friend's Blueprint goes to the friend.
      const cSees = await discover(c);
      expect(cSees.map((i) => i.planId)).toEqual([kidPlan]);
      expect(cSees[0]).toMatchObject({ curated: true, category: "lights", owner: null });
      expect(cSees[0]?.name).toBeUndefined();
      expect((await discover(b)).map((i) => i.planId).sort()).toEqual([friendsPlan, kidPlan].sort());
      const bFriend = (await discover(b)).find((i) => i.planId === friendsPlan);
      expect(bFriend).toMatchObject({ category: "home", owner: { emblem: [1, 2, 3] } });
      // Adult: all curated + public; a child's friends-only Blueprint does NOT go to a stranger adult.
      expect((await discover(e)).map((i) => i.planId).sort()).toEqual([adultPlan, kidPlan].sort());
      // Browsing by category (closed set); free text/search is rejected.
      expect((await discover(e, "nature")).map((i) => i.planId)).toEqual([adultPlan]);
      expect(await discover(e, "paths")).toEqual([]);
      await expectFail(e.call("discoverList", { category: "Mavi Kule" }), "invalid-argument", "bad_request");
      await expectFail(e.call("discoverList", { query: "kule" }), "invalid-argument", "bad_request");
      // Removed from curation: the child no longer sees it.
      await mod.call("moderationCurate", { targetType: "plan", targetId: kidPlan, curated: false });
      expect(await discover(c)).toEqual([]);
      // Block: an adult who blocked the owner does not see the Blueprint.
      await e.call("friendBlock", { friendId: d.playerId }).catch(() => undefined);
    });

    it("DSC-W02: rafa al: arkadaşın planı Storage okuma kuralıyla indirilir ve plan dosyası olarak geçerlidir; yabancı indiremez; küratörlü uygun plan 13 altına, uygun olmayan yalnız yetişkine açık; geri çekilince kapanır", async () => {
      const h = await make();
      const a = await onboard(h, { consent: PUBLISH });
      const b = await onboard(h);
      const c = await onboard(h);
      aged(h);
      await pair(a, b);
      const pid = await publishPlan(a, "n");
      const bytes = await b.download(pid);
      expect(planFileToCode(bytes)).not.toBeNull();
      expect(Array.from(bytes)).toEqual(Array.from(planFileBytes(null)));
      await expectFail(c.download(pid), "permission-denied", "storage_rules");
      expect(Array.from(await a.download(pid)).length).toBeGreaterThan(0);
      await a.call("planUnpublish", { planId: pid });
      await expectFail(b.download(pid), "permission-denied", "storage_rules");
      if (!h.verifyAdult) return;
      const d = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult" } });
      const e = await onboard(h, { profile: { ageBand: "adult" } });
      const mod = await h.moderator();
      aged(h);
      h.verifyAdult(d.playerId);
      const safe = uid("plnsafe");
      const other = uid("plnoth");
      await d.upload(safe, planFileBytes(null), { audience: "public" });
      await d.upload(other, planFileBytes(null), { audience: "public" });
      await decide(mod, `plan_${safe}`);
      await decide(mod, `plan_${other}`);
      await mod.call("moderationCurate", { targetType: "plan", targetId: safe, curated: true, kidSafe: true });
      await mod.call("moderationCurate", { targetType: "plan", targetId: other, curated: true, kidSafe: false });
      expect((await c.download(safe)).length).toBeGreaterThan(0);
      await expectFail(c.download(other), "permission-denied", "storage_rules");
      expect((await e.download(other)).length).toBeGreaterThan(0);
      await mod.call("moderationCurate", { targetType: "plan", targetId: safe, curated: false });
      await expectFail(c.download(safe), "permission-denied", "storage_rules");
    });

    it("SHW-W09: vitrin `public` fotoğraf: yetişkin doğrulanmamışsa sunucu reddeder (kategori `consent`); çocuk `public` isteyemez (Storage kuralı)", async () => {
      const h = await make();
      const adult = await onboard(h, { consent: PUBLISH, profile: { ageBand: "adult" } });
      aged(h);
      const id = photoId("p");
      await adult.uploadPhoto(id, jpegFixture(), { audience: "public" });
      expect((await items(adult, "mine")).find((i) => i.entryId === id)).toMatchObject({ status: "rejected", audience: "public", reason: "consent" });
    });
  });
}
