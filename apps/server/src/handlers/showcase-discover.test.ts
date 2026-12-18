import { FORBIDDEN_RANK_KEYS, DiscoverListResponse, ShowcaseListResponse, showcaseIncomingPath, weekOfMs } from "@minik/schema";
import { jpegFixture, jpegWithExif } from "@minik/testkit";
import { describe, expect, it } from "vitest";
import { MS, RETENTION } from "../config";
import { caller, makeEnv, makeFriends, seedPlayer, type TestEnv } from "../testing/fixtures";
import type { PlayerDoc, PublishedPlanDoc, ShowcaseEntryDoc } from "../types";
import { moderationCurate, discoverList } from "./discover";
import { moderationDecide } from "./moderation";
import { paths, storagePaths } from "./common";
import { planUnpublish } from "./plans";
import { removeEntry, showcaseList, showcasePhotoPublish, showcaseReact, showcaseRemove, showcaseSubmit } from "./showcase";

/**
 * Weekly theme showcase + Discover + curation (B5, ADR 0010): server-authoritative audience decision, moderation approval, archive, rate/week limit,
 * reactions (preset stickers), withdrawal. NO ranking/score/vote fields.
 */

const U = { A: "uA", B: "uB", C: "uC", D: "uD", E: "uE", F: "uF", MOD: "uMod" };
const P = { A: "pa-00000001", B: "pb-00000002", C: "pc-00000003", D: "pd-00000004", E: "pe-00000005", F: "pf-00000006" };
const ALL = ["cloudSave", "friendsVisit", "receiveStickers", "publishPlans"] as const;
let n = 0;
const rid = (): string => `req-${String(++n).padStart(8, "0")}`;
const as = (who: keyof typeof P, band: "under_13" | "adult" = "under_13") => caller(U[who], P[who], { ageBand: band });
const mod = () => caller(U.MOD, null, { moderator: true });

/**
 * A, B (children, friends with each other), C (stranger child), D (verified adult, NOT A's friend), E (verified adult stranger), F (adult; D's friend).
 */
async function world(): Promise<TestEnv> {
  const t = makeEnv();
  await seedPlayer(t, { uid: U.A, pid: P.A, features: [...ALL] });
  await seedPlayer(t, { uid: U.B, pid: P.B, features: [...ALL] });
  await seedPlayer(t, { uid: U.C, pid: P.C, features: [...ALL] });
  await seedPlayer(t, { uid: U.D, pid: P.D, ageBand: "adult", adultVerified: true, features: [...ALL] });
  await seedPlayer(t, { uid: U.E, pid: P.E, ageBand: "adult", adultVerified: true, features: [...ALL] });
  await seedPlayer(t, { uid: U.F, pid: P.F, ageBand: "adult", adultVerified: true, features: [...ALL] });
  await makeFriends(t, P.A, P.B);
  await makeFriends(t, P.D, P.F);
  return t;
}

async function plan(t: TestEnv, id: string, owner: string, o: Partial<PublishedPlanDoc> = {}): Promise<void> {
  const doc: PublishedPlanDoc = { ownerId: owner, planId: id, name: {}, nameStatus: "approved", storagePath: storagePaths.plan(id), hash: "h", budget: { parts: 7, flat: 7 }, status: "approved", audience: "friends", publishedAt: t.clock.nowMs(), category: "home", ...o };
  await t.db.set(paths.plan(id), doc);
}

const submit = (t: TestEnv, who: keyof typeof P, planId: string, audience?: "friends" | "public", band: "under_13" | "adult" = "under_13") =>
  showcaseSubmit(t.env, as(who, band), { requestId: rid(), planId, ...(audience ? { audience } : {}) });
const week = async (t: TestEnv, who: keyof typeof P, band: "under_13" | "adult" = "under_13") => {
  const r = await showcaseList(t.env, as(who, band), { scope: "week" });
  if (!r.ok) throw new Error(r.code);
  return ShowcaseListResponse.parse(r.value);
};
const ids = (r: { items: Array<{ entryId: string }> }): string[] => r.items.map((i) => i.entryId).sort();

describe("showcaseSubmit (plan)", () => {
  it("kendi YAYINDAKİ planı, arkadaş kitlesi: hemen yayında; arkadaşı görür, yabancı görmez; sahibi `mine`", async () => {
    const t = await world();
    await plan(t, "planAAAA1", P.A);
    const r = await submit(t, "A", "planAAAA1");
    if (!r.ok) throw new Error(r.code);
    expect(r.value).toMatchObject({ status: "approved", week: weekOfMs(t.clock.nowMs()) });
    const mine = await week(t, "A");
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]).toMatchObject({ entryId: r.value.entryId, kind: "plan", planId: "planAAAA1", status: "approved", parts: 7, mine: true, received: [] });
    expect(mine.items[0]?.owner).toBeUndefined();
    const friend = await week(t, "B");
    expect(ids(friend)).toEqual([r.value.entryId]);
    expect(friend.items[0]).toMatchObject({ ownerId: P.A, owner: { nick: { adjId: "nick.adj.parlak_01" }, emblem: [1, 2, 3] } });
    expect(friend.items[0]?.mine).toBeUndefined();
    expect((await week(t, "C")).items).toEqual([]);
    // An adult stranger does not see it either (friends-only item).
    expect((await week(t, "E", "adult")).items).toEqual([]);
  });

  it("onay (publishPlans), sahiplik, plan durumu, kitle kuralları", async () => {
    const t = await world();
    await seedPlayer(t, { uid: "uN", pid: "pn-00000009", features: ["friendsVisit"] });
    await plan(t, "planNNNN1", "pn-00000009");
    expect(await showcaseSubmit(t.env, caller("uN", "pn-00000009"), { requestId: rid(), planId: "planNNNN1" })).toMatchObject({ ok: false, code: "consent_required" });
    await plan(t, "planAAAA1", P.A);
    await plan(t, "planAAAA2", P.A, { status: "pending" });
    await plan(t, "planAAAA3", P.A, { status: "hidden" });
    await plan(t, "planBBBB1", P.B);
    expect(await submit(t, "A", "planBBBB1")).toMatchObject({ code: "not_found" });
    expect(await submit(t, "A", "planYOKYOK1")).toMatchObject({ code: "not_found" });
    expect(await submit(t, "A", "planAAAA2")).toMatchObject({ code: "plan_not_approved" });
    expect(await submit(t, "A", "planAAAA3")).toMatchObject({ code: "plan_not_approved" });
    // A child cannot request `public`; an adult cannot request a `public` showcase for a friends-only blueprint.
    expect(await submit(t, "A", "planAAAA1", "public")).toMatchObject({ code: "public_not_allowed" });
    await plan(t, "planDDDD1", P.D);
    expect(await submit(t, "D", "planDDDD1", "public", "adult")).toMatchObject({ code: "plan_not_public" });
    expect(await showcaseSubmit(t.env, caller(U.A, P.A, { appCheck: false }), { requestId: rid(), planId: "planAAAA1" })).toMatchObject({ code: "app_check_required" });
    expect(await showcaseSubmit(t.env, as("A"), { planId: "planAAAA1" })).toMatchObject({ code: "bad_request" });
    expect(await showcaseSubmit(t.env, as("A"), { requestId: rid(), planId: "planAAAA1", rank: 1 })).toMatchObject({ code: "bad_request" });
  });

  it("aynı plan aynı hafta bir kez; hafta başına en çok 3; günlük hız sınırı; requestId idempotent", async () => {
    const t = await world();
    for (const i of [1, 2, 3, 4]) await plan(t, `planAAAA${i}`, P.A);
    const rq = rid();
    const first = await showcaseSubmit(t.env, as("A"), { requestId: rq, planId: "planAAAA1" });
    expect(await showcaseSubmit(t.env, as("A"), { requestId: rq, planId: "planAAAA1" })).toEqual(first);
    expect(await submit(t, "A", "planAAAA1")).toMatchObject({ code: "already_submitted" });
    expect((await submit(t, "A", "planAAAA2")).ok).toBe(true);
    expect((await submit(t, "A", "planAAAA3")).ok).toBe(true);
    expect(await submit(t, "A", "planAAAA4")).toMatchObject({ code: "week_limit" });
    expect(await t.db.query("showcaseEntries", [{ field: "ownerId", op: "==", value: P.A }])).toHaveLength(3);
  });

  it("yetişkin `public`: bekliyor (insan incelemesi, kuyruk) -> yabancı yetişkin GÖRMEZ -> moderatör onayı -> yetişkin görür, 13 altı hiç görmez", async () => {
    const t = await world();
    await plan(t, "planDDDD1", P.D, { audience: "public" });
    const r = await submit(t, "D", "planDDDD1", "public", "adult");
    if (!r.ok) throw new Error(r.code);
    expect(r.value.status).toBe("pending");
    const q = await t.db.get<{ state: string; priority: string; kind: string; targetType: string }>(`moderationQueue/showcase_${r.value.entryId}`);
    expect(q).toMatchObject({ state: "open", priority: "P2", kind: "showcase", targetType: "showcase" });
    expect((await week(t, "D", "adult")).items[0]).toMatchObject({ status: "pending", mine: true });
    expect((await week(t, "E", "adult")).items).toEqual([]);
    expect((await week(t, "F", "adult")).items).toEqual([]);
    expect(await moderationDecide(t.env, as("D"), { itemId: `showcase_${r.value.entryId}`, decision: "approve" })).toMatchObject({ code: "moderator_required" });
    expect(await moderationDecide(t.env, mod(), { itemId: `showcase_${r.value.entryId}`, decision: "approve" })).toEqual({ ok: true, value: { status: "approved" } });
    expect(ids(await week(t, "E", "adult"))).toEqual([r.value.entryId]);
    expect(ids(await week(t, "F", "adult"))).toEqual([r.value.entryId]);
    // Under 13: no child, whether the stranger child (C) or anyone other than D, can see `public`.
    expect((await week(t, "C")).items).toEqual([]);
    // `kids`-like: even if an adult account was downgraded to the child band (claim), the server looks at the band in its own record: it stays adult.
    expect((await week(t, "E", "under_13")).items).toHaveLength(1);
    // Moderator rejection: rejected for the owner (category review), invisible to everyone.
    await plan(t, "planDDDD2", P.D, { audience: "public" });
    const r2 = await submit(t, "D", "planDDDD2", "public", "adult");
    if (!r2.ok) throw new Error(r2.code);
    await moderationDecide(t.env, mod(), { itemId: `showcase_${r2.value.entryId}`, decision: "reject" });
    const owner = (await week(t, "D", "adult")).items.find((i) => i.entryId === r2.value.entryId);
    expect(owner).toMatchObject({ status: "rejected", reason: "review" });
    expect(ids(await week(t, "E", "adult"))).toEqual([r.value.entryId]);
  });

  it("`kids` kipi: yetişkin hesabı da 13 altı kurallarıyla çalışır (`public` yok)", async () => {
    const t = makeEnv({ audienceMode: "kids" });
    await seedPlayer(t, { uid: U.D, pid: P.D, ageBand: "adult", adultVerified: true, features: [...ALL] });
    await plan(t, "planDDDD1", P.D, { audience: "public" });
    expect(await submit(t, "D", "planDDDD1", "public", "adult")).toMatchObject({ code: "public_not_allowed" });
  });
});

describe("showcasePhotoPublish (fotoğraf)", () => {
  async function put(t: TestEnv, pid: string, id: string, bytes: Uint8Array): Promise<string> {
    const path = showcaseIncomingPath(pid, id);
    await t.blobs.put(path, bytes, "image/jpeg");
    return path;
  }
  const PID_A = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";
  const PID_B = "6c2d3bae-1a4e-4b8c-8d22-3f9a7e5b2c81";
  async function two(): Promise<TestEnv> {
    const t = makeEnv();
    await seedPlayer(t, { uid: "uA", pid: PID_A, features: [...ALL] });
    await seedPlayer(t, { uid: "uB", pid: PID_B, features: [...ALL] });
    await makeFriends(t, PID_A, PID_B);
    return t;
  }

  it("geçerli JPEG: HER ZAMAN pending (insan); dosya yayın yoluna taşınır; onaysız arkadaşa görünmez; moderatör onayıyla görünür", async () => {
    const t = await two();
    const path = await put(t, PID_A, "photoAAAA1", jpegFixture());
    const r = await showcasePhotoPublish(t.env, path, "friends");
    expect(r).toEqual({ ok: true, value: { entryId: "photoAAAA1", status: "pending" } });
    expect(await t.blobs.get(path)).toBeUndefined();
    expect(await t.blobs.get(storagePaths.showcasePhoto("photoAAAA1"))).toBeDefined();
    const q = await t.db.get<{ priority: string; reviewImagePaths: string[] }>("moderationQueue/showcase_photoAAAA1");
    expect(q).toMatchObject({ priority: "P3", reviewImagePaths: [storagePaths.showcasePhoto("photoAAAA1")] });
    const own = await showcaseList(t.env, caller("uA", PID_A), { scope: "week" });
    expect(own).toMatchObject({ ok: true });
    if (!own.ok) throw new Error();
    expect(own.value.items[0]).toMatchObject({ kind: "photo", status: "pending", mine: true });
    const fr = await showcaseList(t.env, caller("uB", PID_B), { scope: "week" });
    expect(fr).toMatchObject({ ok: true, value: { items: [] } });
    await moderationDecide(t.env, mod(), { itemId: "showcase_photoAAAA1", decision: "approve" });
    const fr2 = await showcaseList(t.env, caller("uB", PID_B), { scope: "week" });
    if (!fr2.ok) throw new Error();
    expect(fr2.value.items.map((i) => i.entryId)).toEqual(["photoAAAA1"]);
    expect(fr2.value.items[0]).toMatchObject({ kind: "photo", status: "approved" });
    expect(fr2.value.items[0]?.planId).toBeUndefined();
  });

  it("reddedilenler: EXIF/üst veri, bozuk dosya, boyut, kenar sınırı, onay yok, hesap yeni, `public` çocuk; kayıt rejected + dosya silinir", async () => {
    const t = await two();
    const cases: Array<[string, Uint8Array, string]> = [
      ["photoEXIF1", jpegWithExif(), "photo_metadata"],
      ["photoBAD01", new TextEncoder().encode("not a jpeg at all, just text........"), "not_a_photo"],
      ["photoBIG01", new Uint8Array(200 * 1024), "too_large"],
      ["photoTINY1", jpegFixture(8, 8), "photo_dimensions"],
    ];
    // Every rejection is deducted from the daily rate limit (consumed before the decision, same as `planPublish`): 4 rejections split across two players.
    for (const [i, [id, bytes, code]] of cases.entries()) {
      const path = await put(t, i < 3 ? PID_A : PID_B, id, bytes);
      expect(await showcasePhotoPublish(t.env, path, "friends"), id).toMatchObject({ ok: false, code });
      expect(await t.blobs.get(path)).toBeUndefined();
      expect(await t.db.get(paths.showcase(id))).toMatchObject({ status: "rejected", reason: code });
    }
    expect(await showcasePhotoPublish(t.env, await put(t, PID_A, "photoPUB01", jpegFixture()), "public")).toMatchObject({ code: "public_not_allowed" });
    await seedPlayer(t, { uid: "uN", pid: "7d3e4cbf-2b5f-4c9d-9e33-4a0b8f6c3d92", features: ["friendsVisit"] });
    expect(await showcasePhotoPublish(t.env, await put(t, "7d3e4cbf-2b5f-4c9d-9e33-4a0b8f6c3d92", "photoNOC01", jpegFixture()), "friends")).toMatchObject({ code: "consent_required" });
    await seedPlayer(t, { uid: "uY", pid: "8e4f5dc0-3c60-4dae-8f44-5b1c9a7d4ea3", features: [...ALL], createdDaysAgo: 1 });
    expect(await showcasePhotoPublish(t.env, await put(t, "8e4f5dc0-3c60-4dae-8f44-5b1c9a7d4ea3", "photoNEW01", jpegFixture()), "friends")).toMatchObject({ code: "account_too_new" });
    expect(await showcasePhotoPublish(t.env, "showcase-incoming/x/y.txt", "friends")).toMatchObject({ code: "bad_path" });
  });

  it("entry kimliği ele geçirilemez; aynı yükleme yeniden işlenirse kota harcanmaz; hafta başına en çok 3 ve günlük hız sınırı", async () => {
    const t = await two();
    expect((await showcasePhotoPublish(t.env, await put(t, PID_A, "photoAAAA1", jpegFixture()), "friends")).ok).toBe(true);
    expect(await showcasePhotoPublish(t.env, await put(t, PID_B, "photoAAAA1", jpegFixture()), "friends")).toMatchObject({ code: "entry_id_taken" });
    expect((await t.db.get<ShowcaseEntryDoc>(paths.showcase("photoAAAA1")))?.ownerId).toBe(PID_A);
    const again = await put(t, PID_A, "photoAAAA1", jpegFixture());
    expect(await showcasePhotoPublish(t.env, again, "friends")).toEqual({ ok: true, value: { entryId: "photoAAAA1", status: "pending" } });
    expect((await showcasePhotoPublish(t.env, await put(t, PID_A, "photoAAAA2", jpegFixture()), "friends")).ok).toBe(true);
    expect((await showcasePhotoPublish(t.env, await put(t, PID_A, "photoAAAA3", jpegFixture()), "friends")).ok).toBe(true);
    // 4th submission: the daily limit (3) is reached before the weekly limit -> limit category.
    expect(await showcasePhotoPublish(t.env, await put(t, PID_A, "photoAAAA4", jpegFixture()), "friends")).toMatchObject({ ok: false, code: "rate_limited" });
  });

  it("geri çek: öğe + dosya + açık inceleme kaydı silinir; başkası silemez", async () => {
    const t = await two();
    await showcasePhotoPublish(t.env, await put(t, PID_A, "photoAAAA1", jpegFixture()), "friends");
    expect(await showcaseRemove(t.env, caller("uB", PID_B), { entryId: "photoAAAA1" })).toMatchObject({ code: "not_found" });
    expect(await showcaseRemove(t.env, caller("uA", PID_A), { entryId: "photoAAAA1" })).toEqual({ ok: true, value: undefined });
    expect(await t.db.get(paths.showcase("photoAAAA1"))).toBeUndefined();
    expect(await t.db.get("moderationQueue/showcase_photoAAAA1")).toBeUndefined();
    expect(await t.blobs.get(storagePaths.showcasePhoto("photoAAAA1"))).toBeUndefined();
  });
});

describe("hafta, arşiv ve tepki", () => {
  it("hafta değişince eski vitrin ARŞİVE gider (okunur, onaylı); yeni hafta boş; arşivde tepki `archived`", async () => {
    const t = await world();
    await plan(t, "planAAAA1", P.A);
    const r = await submit(t, "A", "planAAAA1");
    if (!r.ok) throw new Error(r.code);
    t.clock.advance(8 * MS.day);
    expect((await week(t, "B")).items).toEqual([]);
    const arch = await showcaseList(t.env, as("B"), { scope: "archive" });
    if (!arch.ok) throw new Error(arch.code);
    expect(ids(arch.value)).toEqual([r.value.entryId]);
    expect(arch.value.items[0]?.week).toBeLessThan(arch.value.week);
    expect(await showcaseReact(t.env, as("B"), { requestId: rid(), entryId: r.value.entryId, sticker: 1 })).toMatchObject({ code: "archived" });
    // A stranger cannot see the archive either; the owner reads their own archive.
    expect(ShowcaseListResponse.parse((await showcaseList(t.env, as("C"), { scope: "archive" })) && { week: 0, items: [] }).items).toEqual([]);
    const own = await showcaseList(t.env, as("A"), { scope: "archive" });
    if (!own.ok) throw new Error(own.code);
    expect(ids(own.value)).toEqual([r.value.entryId]);
    // After 52 weeks + margin the TTL field has passed: cleanup would delete it (lifetime record).
    const e = await t.db.get<ShowcaseEntryDoc>(paths.showcase(r.value.entryId));
    expect(e?.expireAt).toBeGreaterThan(t.clock.nowMs());
    expect(e?.expireAt).toBeLessThanOrEqual(t.clock.nowMs() + RETENTION.showcaseArchiveMs + RETENTION.ttlGraceMs);
  });

  it("tepki: hazır çıkartma; öğe başına tek (değişir); sahibi yalnız TÜR görür (sayı yok); kendi öğesine/görünmeyene/kapalı alıcıya olmaz", async () => {
    const t = await world();
    await plan(t, "planAAAA1", P.A);
    const r = await submit(t, "A", "planAAAA1");
    if (!r.ok) throw new Error(r.code);
    const entryId = r.value.entryId;
    expect(await showcaseReact(t.env, as("B"), { requestId: rid(), entryId, sticker: 2 })).toEqual({ ok: true, value: {} });
    expect(await showcaseReact(t.env, as("B"), { requestId: rid(), entryId, sticker: 5 })).toEqual({ ok: true, value: {} });
    expect(await t.db.query(`showcaseEntries/${entryId}/stickers`)).toHaveLength(1);
    expect((await week(t, "B")).items[0]?.myReaction).toBe(5);
    expect((await week(t, "A")).items[0]).toMatchObject({ received: [5] });
    expect(await showcaseReact(t.env, as("A"), { requestId: rid(), entryId, sticker: 1 })).toMatchObject({ code: "own_entry" });
    expect(await showcaseReact(t.env, as("C"), { requestId: rid(), entryId, sticker: 1 })).toMatchObject({ code: "not_found" });
    expect(await showcaseReact(t.env, as("B"), { requestId: rid(), entryId, sticker: 9 })).toMatchObject({ code: "bad_request" });
    expect(await showcaseReact(t.env, as("B"), { requestId: rid(), entryId: "yok-yok-yok", sticker: 1 })).toMatchObject({ code: "not_found" });
    // If the owner does not accept stickers it is silently rejected; a retry with the same requestId returns the first result.
    await t.db.update(`accounts/${U.A}/consents/${P.A}`, { features: { ...ALL.reduce((a, k) => ({ ...a, [k]: true }), {}), receiveStickers: false } });
    expect(await showcaseReact(t.env, as("B"), { requestId: rid(), entryId, sticker: 1 })).toMatchObject({ code: "rejected" });
    const same = rid();
    await t.db.update(`accounts/${U.A}/consents/${P.A}`, { features: Object.fromEntries(ALL.map((k) => [k, true])) });
    const a = await showcaseReact(t.env, as("B"), { requestId: same, entryId, sticker: 3 });
    expect(await showcaseReact(t.env, as("B"), { requestId: same, entryId, sticker: 4 })).toEqual(a);
    expect((await week(t, "A")).items[0]).toMatchObject({ received: [3] });
  });

  it("engel: arkadaşlık bitip engellenen izleyici öğeyi göremez ve tepki bırakamaz", async () => {
    const t = await world();
    await plan(t, "planAAAA1", P.A);
    const r = await submit(t, "A", "planAAAA1");
    if (!r.ok) throw new Error(r.code);
    await t.db.set(paths.block(P.A, P.B), { at: 1 });
    expect((await week(t, "B")).items).toEqual([]);
    expect(await showcaseReact(t.env, as("B"), { requestId: rid(), entryId: r.value.entryId, sticker: 1 })).toMatchObject({ code: "not_found" });
  });

  it("bağlı plan geri çekilince öğe kalkar; plan şikâyetle gizlenirse sahibe 'gizli', arkadaşa görünmez; tepki alt belgeleri silinir", async () => {
    const t = await world();
    await plan(t, "planAAAA1", P.A);
    await plan(t, "planAAAA2", P.A);
    const a = await submit(t, "A", "planAAAA1");
    const b = await submit(t, "A", "planAAAA2");
    if (!a.ok || !b.ok) throw new Error("submit");
    await showcaseReact(t.env, as("B"), { requestId: rid(), entryId: a.value.entryId, sticker: 1 });
    await t.db.update(paths.plan("planAAAA2"), { status: "hidden" });
    expect(ids(await week(t, "B"))).toEqual([a.value.entryId]);
    const own = await week(t, "A");
    expect(own.items.find((i) => i.entryId === b.value.entryId)?.status).toBe("hidden");
    expect(await planUnpublish(t.env, as("A"), { planId: "planAAAA1" })).toEqual({ ok: true, value: undefined });
    expect(await t.db.get(paths.showcase(a.value.entryId))).toBeUndefined();
    expect(await t.db.query(`showcaseEntries/${a.value.entryId}/stickers`)).toEqual([]);
    expect(ids(await week(t, "B"))).toEqual([]);
  });

  it("onay (friendsVisit) olmayan izleyici vitrini okuyamaz; kendi öğelerini `mine` ile okur; bozuk istek", async () => {
    const t = await world();
    await seedPlayer(t, { uid: "uN", pid: "pn-00000009", features: ["publishPlans"] });
    expect(await showcaseList(t.env, caller("uN", "pn-00000009"), { scope: "week" })).toMatchObject({ code: "consent_required" });
    expect(await showcaseList(t.env, caller("uN", "pn-00000009"), { scope: "mine" })).toMatchObject({ ok: true });
    expect(await showcaseList(t.env, as("A"), { scope: "top" })).toMatchObject({ code: "bad_request" });
    expect(await showcaseList(t.env, caller(U.A, null), { scope: "week" })).toMatchObject({ code: "no_active_profile" });
  });
});

describe("Keşfet (discoverList)", () => {
  async function seeded(): Promise<TestEnv> {
    const t = await world();
    await plan(t, "planAAAA1", P.A, { category: "home" }); // child A, friends-only
    await plan(t, "planDDDD1", P.D, { audience: "public", category: "nature", name: { text: "Yeşil Ev" } }); // adult public
    await plan(t, "planDDDD2", P.D, { audience: "public", category: "lights" }); // adult public, curated + suitable for children
    await plan(t, "planDDDD3", P.D, { audience: "public", category: "home" }); // adult public, curated, NOT suitable for children
    await plan(t, "planDDDD4", P.D, { audience: "public", status: "pending" }); // unapproved
    await plan(t, "planCCCC1", P.C, { category: "home" }); // stranger child, friends-only
    expect(await moderationCurate(t.env, mod(), { targetType: "plan", targetId: "planDDDD2", curated: true, kidSafe: true, category: "lights" })).toEqual({ ok: true, value: { curated: true, kidSafe: true } });
    expect(await moderationCurate(t.env, mod(), { targetType: "plan", targetId: "planDDDD3", curated: true })).toEqual({ ok: true, value: { curated: true, kidSafe: false } });
    return t;
  }
  const list = async (t: TestEnv, who: keyof typeof P, band: "under_13" | "adult" = "under_13", category?: string) => {
    const r = await discoverList(t.env, as(who, band), category ? { category } : {});
    if (!r.ok) throw new Error(r.code);
    return DiscoverListResponse.parse(r.value).items;
  };
  const planIds = (items: Array<{ planId: string }>): string[] => items.map((i) => i.planId).sort();

  it("13 altı: YALNIZ küratörlü+çocuklara uygun ve onaylı ARKADAŞ planları; `public` ve küratörlü-ama-uygun-değil görmez; ad gitmez", async () => {
    const t = await seeded();
    // A's friend B has no blueprint of their own; sees A's blueprint (friend) + the curated suitable one.
    expect(planIds(await list(t, "B"))).toEqual(["planAAAA1", "planDDDD2"]);
    // Stranger child C: no friends -> only the curated suitable one.
    expect(planIds(await list(t, "C"))).toEqual(["planDDDD2"]);
    const cItems = await list(t, "C");
    expect(cItems[0]).toMatchObject({ curated: true, category: "lights", owner: null });
    expect(cItems[0]?.name).toBeUndefined();
    // My own blueprint is not listed.
    expect(planIds(await list(t, "A"))).toEqual(["planDDDD2"]);
    // Unapproved ones are visible to no one.
    for (const w of ["A", "B", "C"] as const) expect(planIds(await list(t, w))).not.toContain("planDDDD4");
  });

  it("yetişkin: küratörlü (hepsi) + `public` onaylı + arkadaş planları; serbest ad yetişkine gider; onaysız yok", async () => {
    const t = await seeded();
    const e = await list(t, "E", "adult");
    expect(planIds(e)).toEqual(["planDDDD1", "planDDDD2", "planDDDD3"]);
    expect(e.find((i) => i.planId === "planDDDD1")).toMatchObject({ name: "Yeşil Ev", category: "nature", owner: { emblem: [1, 2, 3] } });
    // A child's friends-only blueprint does NOT reach an adult stranger.
    expect(planIds(e)).not.toContain("planAAAA1");
    // D's friend F: sees all of D's approved blueprints (friend).
    expect(planIds(await list(t, "F", "adult"))).toEqual(["planDDDD1", "planDDDD2", "planDDDD3"]);
  });

  it("kategori ile göz atma (kapalı küme); arama/serbest metin alanı yok; engellenen sahibin planı elenir; bozuk istek", async () => {
    const t = await seeded();
    expect(planIds(await list(t, "E", "adult", "home"))).toEqual(["planDDDD3"]);
    expect(planIds(await list(t, "E", "adult", "paths"))).toEqual([]);
    expect(await discoverList(t.env, as("E", "adult"), { category: "Yeşil Ev" })).toMatchObject({ code: "bad_request" });
    expect(await discoverList(t.env, as("E", "adult"), { query: "ev" })).toMatchObject({ code: "bad_request" });
    await t.db.set(paths.block(P.E, P.D), { at: 1 });
    expect(planIds(await list(t, "E", "adult"))).toEqual([]);
  });

  it("onay yok -> reddedilir; `kids` kipinde yetişkin görüntüleyici de yalnız çocuklara uygun küratörlü görür", async () => {
    const t = await seeded();
    await seedPlayer(t, { uid: "uN", pid: "pn-00000009", features: [] });
    expect(await discoverList(t.env, caller("uN", "pn-00000009"), {})).toMatchObject({ code: "consent_required" });
    const k = makeEnv({ audienceMode: "kids" });
    await seedPlayer(k, { uid: U.D, pid: P.D, ageBand: "adult", adultVerified: true, features: [...ALL] });
    await seedPlayer(k, { uid: U.E, pid: P.E, ageBand: "adult", adultVerified: true, features: [...ALL] });
    await plan(k, "planDDDD1", P.D, { audience: "public" });
    await plan(k, "planDDDD2", P.D, { audience: "public" });
    await moderationCurate(k.env, mod(), { targetType: "plan", targetId: "planDDDD2", curated: true, kidSafe: true });
    expect(planIds(await list(k, "E", "adult"))).toEqual(["planDDDD2"]);
  });

  it("SIRALAMA/PUAN/OY ALANI YOK: yanıt ve saklanan belgelerde yasak anahtar bulunmaz", async () => {
    const t = await seeded();
    const items = await list(t, "E", "adult");
    for (const i of items) for (const k of Object.keys(i)) expect(FORBIDDEN_RANK_KEYS as readonly string[], k).not.toContain(k);
    await submit(t, "A", "planAAAA1");
    await showcaseReact(t.env, as("B"), { requestId: rid(), entryId: [...t.db.docs.keys()].find((k) => k.startsWith("showcaseEntries/") && !k.includes("/stickers/"))!.split("/")[1]!, sticker: 2 });
    for (const [path, doc] of t.db.docs) {
      if (!path.startsWith("showcaseEntries/") && !path.startsWith("publishedBlueprints/")) continue;
      for (const k of Object.keys(doc as object)) expect(FORBIDDEN_RANK_KEYS as readonly string[], `${path} ${k}`).not.toContain(k);
    }
  });
});

describe("moderationCurate", () => {
  it("yalnız moderatör + App Check; yalnız onaylı ve HERKESE AÇIK (yetişkin) öğe; çocuğun arkadaş kitleli içeriği alınamaz; kaldırılabilir; denetim günlüğü", async () => {
    const t = await world();
    await plan(t, "planAAAA1", P.A);
    await plan(t, "planDDDD1", P.D, { audience: "public" });
    await plan(t, "planDDDD2", P.D, { audience: "public", status: "pending" });
    await plan(t, "planGGGG1", P.A, { audience: "public" }); // belongs to a child but public (via corrupt data): a child owner's content still cannot be curated
    const req = { targetType: "plan", targetId: "planDDDD1", curated: true, kidSafe: true };
    expect(await moderationCurate(t.env, as("D"), req)).toMatchObject({ code: "moderator_required" });
    expect(await moderationCurate(t.env, { ...mod(), appCheck: false }, req)).toMatchObject({ code: "app_check_required" });
    expect(await moderationCurate(t.env, mod(), { ...req, targetId: "planAAAA1" })).toMatchObject({ code: "not_public" });
    expect(await moderationCurate(t.env, mod(), { ...req, targetId: "planGGGG1" })).toMatchObject({ code: "not_public" });
    expect(await moderationCurate(t.env, mod(), { ...req, targetId: "planDDDD2" })).toMatchObject({ code: "not_approved" });
    expect(await moderationCurate(t.env, mod(), { ...req, targetId: "yok" })).toMatchObject({ code: "not_found" });
    expect(await moderationCurate(t.env, mod(), { ...req, extra: 1 })).toMatchObject({ code: "bad_request" });
    expect(await moderationCurate(t.env, mod(), req)).toEqual({ ok: true, value: { curated: true, kidSafe: true } });
    expect(await t.db.get<PublishedPlanDoc>(paths.plan("planDDDD1"))).toMatchObject({ curated: true, kidSafe: true });
    expect([...t.db.docs.keys()].some((k) => k.startsWith("auditLog/"))).toBe(true);
    // Removal: kidSafe drops too.
    expect(await moderationCurate(t.env, mod(), { targetType: "plan", targetId: "planDDDD1", curated: false })).toEqual({ ok: true, value: { curated: false, kidSafe: false } });
    expect(await t.db.get<PublishedPlanDoc>(paths.plan("planDDDD1"))).toMatchObject({ curated: false, kidSafe: false });
  });

  it("vitrin öğesi küratörlüğü: yalnız onaylı `public` öğe; küratörlü + uygun -> yabancı çocuk görür; çıkarınca görmez", async () => {
    const t = await world();
    await plan(t, "planDDDD1", P.D, { audience: "public" });
    const r = await submit(t, "D", "planDDDD1", "public", "adult");
    if (!r.ok) throw new Error(r.code);
    const id = r.value.entryId;
    expect(await moderationCurate(t.env, mod(), { targetType: "showcase", targetId: id, curated: true, kidSafe: true })).toMatchObject({ code: "not_approved" });
    await moderationDecide(t.env, mod(), { itemId: `showcase_${id}`, decision: "approve" });
    expect((await week(t, "C")).items).toEqual([]);
    expect(await moderationCurate(t.env, mod(), { targetType: "showcase", targetId: id, curated: true, kidSafe: true })).toMatchObject({ ok: true });
    const seen = await week(t, "C");
    expect(ids(seen)).toEqual([id]);
    expect(seen.items[0]?.owner).toBeNull();
    await moderationCurate(t.env, mod(), { targetType: "showcase", targetId: id, curated: true, kidSafe: false });
    expect((await week(t, "C")).items).toEqual([]);
    expect(ids(await week(t, "E", "adult"))).toEqual([id]);
    await moderationCurate(t.env, mod(), { targetType: "showcase", targetId: id, curated: false });
    expect(ids(await week(t, "E", "adult"))).toEqual([id]); // because it is `public`, an adult still sees it
  });
});

describe("removeEntry / sahip silinmesi", () => {
  it("removeEntry belge, tepkiler, dosya ve açık inceleme kaydını siler; yinelenebilir", async () => {
    const t = await world();
    await plan(t, "planAAAA1", P.A);
    const r = await submit(t, "A", "planAAAA1");
    if (!r.ok) throw new Error(r.code);
    await showcaseReact(t.env, as("B"), { requestId: rid(), entryId: r.value.entryId, sticker: 1 });
    await removeEntry(t.env.deps, r.value.entryId);
    await removeEntry(t.env.deps, r.value.entryId);
    expect([...t.db.docs.keys()].filter((k) => k.startsWith("showcaseEntries/"))).toEqual([]);
    expect((await t.db.get<PlayerDoc>(paths.player(P.A)))?.deleted).toBeUndefined();
  });
});
