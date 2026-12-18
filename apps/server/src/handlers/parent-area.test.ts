import { describe, expect, it } from "vitest";
import { BlockListResponse, DataSummaryResponse, FriendListResponse, FriendRequestListResponse } from "@minik/schema";
import { caller, fullSaveBytes, makeEnv, makeFriends, PLAYER_A, PLAYER_B, DEVICE_1, rid, seedPlayer, type TestEnv } from "../testing/fixtures";
import type { ConsentDoc, DeletionRequestDoc, FriendDoc, FriendRequestDoc, PlayerDoc, ProfileCard, ReportDoc } from "../types";
import { storagePaths } from "./common";
import { accountDelete, backupList, backupRestore, report } from "./client-api";
import { consentRevoke } from "./account";
import { dataSummary, deletionCancel, onDeletionRequested } from "./lifecycle";
import { blockList, blockRemove, friendList, friendRemove, friendRequestList, friendResolve, parentCodeCreate } from "./social";
import { onReportCreated } from "./moderation";

/**
 * Parent area (B3): every friendship needs individual parental consent (server-authoritative), pending request / friend / block lists,
 * data rights (review, deletion), cloud backup permission. The contract tests (3 backends) test the same behavior at the wire level;
 * here the server's defense layers and states that the contract cannot produce (fake/corrupt documents) are tested.
 */

const UA = "u-a";
const UB = "u-b";
const A = () => caller(UA, PLAYER_A);
const B = () => caller(UB, PLAYER_B);

async function pending(t: TestEnv, id = "fr1", patch: Partial<FriendRequestDoc> = {}): Promise<void> {
  const now = t.clock.nowMs();
  await t.db.set(`friendRequests/${id}`, { fromPlayerId: PLAYER_B, toPlayerId: PLAYER_A, via: "qr", state: "pending_parent", parentOk: { from: false, to: false }, createdAt: now, expiresAt: now + 14 * 86_400_000, ...patch } satisfies FriendRequestDoc);
}
const setConsent = (t: TestEnv, uid: string, pid: string, patch: Partial<ConsentDoc>) => t.db.update(`accounts/${uid}/consents/${pid}`, patch);

describe("friendResolve: onay ve ebeveyn dogrulamasi", () => {
  it("onaylayan tarafta friendsVisit onayi yoksa consent_required; red her zaman serbest", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: UA, pid: PLAYER_A, features: [] });
    await seedPlayer(t, { uid: UB, pid: PLAYER_B, features: ["friendsVisit"] });
    await pending(t);
    expect(await friendResolve(t.env, A(), { requestId: "fr1", approve: true })).toMatchObject({ code: "consent_required" });
    expect((await t.db.get<FriendRequestDoc>("friendRequests/fr1"))?.parentOk).toEqual({ from: false, to: false });
    expect(await friendResolve(t.env, A(), { requestId: "fr1", approve: false })).toEqual({ ok: true, value: { state: "declined" } });
  });

  it("13 alti: kisinin KENDI onayi (self_*) ebeveyn izni sayilmaz -> parent_approval_required; VPC onayi gecerli", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: UA, pid: PLAYER_A, ageBand: "under_13", features: ["friendsVisit"] });
    await seedPlayer(t, { uid: UB, pid: PLAYER_B, ageBand: "adult", features: ["friendsVisit"] });
    await pending(t);
    await setConsent(t, UA, PLAYER_A, { method: "self_adult" });
    expect(await friendResolve(t.env, A(), { requestId: "fr1", approve: true })).toMatchObject({ code: "parent_approval_required" });
    await setConsent(t, UA, PLAYER_A, { method: "knowledge_check" });
    expect(await friendResolve(t.env, A(), { requestId: "fr1", approve: true })).toEqual({ ok: true, value: { state: "pending_parent" } });
    expect((await t.db.get<FriendRequestDoc>("friendRequests/fr1"))?.approvedBy).toEqual({ to: UA });
  });

  it("13-17: yerel izin yasinin altinda ebeveyn onayi (TR), ustunde kendi onayi yeter (US)", async () => {
    for (const [country, method, expected] of [
      ["TR", "self_teen", "parent_approval_required"],
      ["TR", "card_micro", "pending_parent"],
      ["US", "self_teen", "pending_parent"],
    ] as const) {
      const t = makeEnv();
      await seedPlayer(t, { uid: UA, pid: PLAYER_A, ageBand: "16_17", country, features: ["friendsVisit"] });
      await seedPlayer(t, { uid: UB, pid: PLAYER_B, ageBand: "adult", features: ["friendsVisit"] });
      await pending(t);
      await setConsent(t, UA, PLAYER_A, { method });
      const r = await friendResolve(t.env, A(), { requestId: "fr1", approve: true });
      if (expected === "pending_parent") expect(r).toEqual({ ok: true, value: { state: "pending_parent" } });
      else expect(r).toMatchObject({ code: expected });
    }
  });

  it("kids kipinde yetiskin beyani da 13 altidir: kendi onayi ebeveyn izni sayilmaz", async () => {
    const t = makeEnv({ audienceMode: "kids" });
    await seedPlayer(t, { uid: UA, pid: PLAYER_A, ageBand: "adult", features: ["friendsVisit"] });
    await seedPlayer(t, { uid: UB, pid: PLAYER_B, ageBand: "adult", features: ["friendsVisit"] });
    await pending(t);
    await setConsent(t, UA, PLAYER_A, { method: "self_adult" });
    expect(await friendResolve(t.env, A(), { requestId: "fr1", approve: true })).toMatchObject({ code: "parent_approval_required" });
  });

  it("etkinlestirme anaokulu yeniden denetler: ebeveyn onayi kaydi (approvedBy) olmayan 13 alti taraf, iki taraf `parentOk` gorunse bile aktif olmaz", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: UA, pid: PLAYER_A, ageBand: "adult", features: ["friendsVisit"] });
    await seedPlayer(t, { uid: UB, pid: PLAYER_B, ageBand: "under_13", features: ["friendsVisit"] });
    // Fake/corrupt document: side B (under 13, `from`) appears approved but there is no approving record.
    await pending(t, "fr1", { parentOk: { from: true, to: false } });
    expect(await friendResolve(t.env, A(), { requestId: "fr1", approve: true })).toMatchObject({ code: "parent_approval_required" });
    expect(await t.db.get(`players/${PLAYER_A}/friends/${PLAYER_B}`)).toBeUndefined();
    expect(await t.db.get(`players/${PLAYER_B}/friends/${PLAYER_A}`)).toBeUndefined();
    // Also not active if someone else's account is recorded as the approver (`approvedBy.from` != owner).
    await pending(t, "fr2", { parentOk: { from: true, to: false }, approvedBy: { from: "baska-hesap" } });
    expect(await friendResolve(t.env, A(), { requestId: "fr2", approve: true })).toMatchObject({ code: "parent_approval_required" });
    // With the correct record it becomes active.
    await pending(t, "fr3", { parentOk: { from: true, to: false }, approvedBy: { from: UB } });
    expect(await friendResolve(t.env, A(), { requestId: "fr3", approve: true })).toEqual({ ok: true, value: { state: "active" } });
    expect(await t.db.get<FriendDoc>(`players/${PLAYER_A}/friends/${PLAYER_B}`)).toMatchObject({ status: "active" });
  });

  it("ilk onaydan sonra karsi taraf onayini geri cektiyse / engellediyse etkinlestirme reddedilir", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: UA, pid: PLAYER_A, features: ["friendsVisit"] });
    await seedPlayer(t, { uid: UB, pid: PLAYER_B, features: ["friendsVisit"] });
    await pending(t, "fr1", { parentOk: { from: true, to: false }, approvedBy: { from: UB } });
    await setConsent(t, UB, PLAYER_B, { state: "revoked", features: {} });
    expect(await friendResolve(t.env, A(), { requestId: "fr1", approve: true })).toMatchObject({ code: "request_invalid" });
    await setConsent(t, UB, PLAYER_B, { state: "granted", features: { friendsVisit: true } });
    await t.db.set(`players/${PLAYER_A}/blocks/${PLAYER_B}`, { at: 1 });
    expect(await friendResolve(t.env, A(), { requestId: "fr1", approve: true })).toMatchObject({ code: "request_invalid" });
    await t.db.delete(`players/${PLAYER_A}/blocks/${PLAYER_B}`);
    expect(await friendResolve(t.env, A(), { requestId: "fr1", approve: true })).toEqual({ ok: true, value: { state: "active" } });
  });

  it("silme bekleyen (gizli) profil icin onay reddedilir", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: UA, pid: PLAYER_A, features: ["friendsVisit"] });
    await seedPlayer(t, { uid: UB, pid: PLAYER_B, features: ["friendsVisit"] });
    await pending(t);
    await t.db.update(`players/${PLAYER_B}`, { deleted: true });
    expect(await friendResolve(t.env, A(), { requestId: "fr1", approve: true })).toMatchObject({ code: "request_invalid" });
  });
});

describe("ebeveyn alani listeleri", () => {
  async function world(): Promise<TestEnv> {
    const t = makeEnv();
    await seedPlayer(t, { uid: UA, pid: PLAYER_A, ageBand: "under_13", features: ["friendsVisit"] });
    await seedPlayer(t, { uid: UB, pid: PLAYER_B, ageBand: "adult", features: ["friendsVisit"] });
    await t.db.set(`profiles/${PLAYER_B}`, { nick: { adjId: "nick.adj.parlak_01", nounId: "x" }, emblem: [4, 5, 6], snapshotVer: 0, thumbPath: null, nickText: "Deniz Kaptan" } satisfies ProfileCard);
    return t;
  }

  it("bekleyen istekler: karsi kart sunucudan gelir; yetiskin serbest adi 13 alti izleyiciye gonderilmez; suresi dolan listelenmez", async () => {
    const t = await world();
    await pending(t, "fr1", { parentOk: { from: true, to: false }, approvedBy: { from: UB } });
    await pending(t, "fr-old", { expiresAt: t.clock.nowMs() - 1 });
    const forChild = await friendRequestList(t.env, A(), {});
    if (!forChild.ok) throw new Error(forChild.code);
    const parsed = FriendRequestListResponse.parse(forChild.value);
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0]).toMatchObject({ requestId: "fr1", side: "to", mineApproved: false, theirApproved: true, needsParent: true });
    expect(parsed.items[0]!.other).toEqual({ nick: { adjId: "nick.adj.parlak_01", nounId: "x" }, emblem: [4, 5, 6], snapshotVer: 0, thumbPath: null });
    const forAdult = await friendRequestList(t.env, B(), {});
    if (!forAdult.ok) throw new Error(forAdult.code);
    expect(forAdult.value.items[0]).toMatchObject({ side: "from", mineApproved: true, needsParent: false });
    // To an adult viewer (another adult) the free-text name is sent.
    await seedPlayer(t, { uid: "u-c", pid: "c-c-c", ageBand: "adult", features: ["friendsVisit"] });
    await t.db.set("friendRequests/fr9", { fromPlayerId: "c-c-c", toPlayerId: PLAYER_B, via: "code", state: "pending_parent", parentOk: { from: false, to: false }, createdAt: 1, expiresAt: t.clock.nowMs() + 1000 } satisfies FriendRequestDoc);
    const c = await friendRequestList(t.env, caller("u-c", "c-c-c"), {});
    if (!c.ok) throw new Error(c.code);
    expect(c.value.items[0]!.other.nickText).toBe("Deniz Kaptan");
    // A hidden profile card is not listed; a malformed payload and a profile without consent are rejected.
    await t.db.update(`profiles/${PLAYER_B}`, { hidden: true });
    const hidden = await friendRequestList(t.env, A(), {});
    expect(hidden).toEqual({ ok: true, value: { items: [] } });
    expect(await friendRequestList(t.env, A(), { x: 1 })).toMatchObject({ code: "bad_request" });
    await setConsent(t, UA, PLAYER_A, { state: "revoked", features: {} });
    expect(await friendRequestList(t.env, A(), {})).toMatchObject({ code: "consent_required" });
  });

  it("arkadaslar: kartli; kaldir ve engelle; engellenenler listelenir, kaldirilir; baskasinin engeli kaldirilmaz", async () => {
    const t = await world();
    await makeFriends(t, PLAYER_A, PLAYER_B);
    const fl = await friendList(t.env, A(), {});
    if (!fl.ok) throw new Error(fl.code);
    const friends = FriendListResponse.parse(fl.value).items;
    expect(friends).toHaveLength(1);
    expect(friends[0]).toMatchObject({ friendId: PLAYER_B, addedVia: "qr" });
    expect(friends[0]!.card).not.toHaveProperty("nickText");
    await friendRemove(t.env, A(), { friendId: PLAYER_B, block: true });
    expect(await friendList(t.env, A(), {})).toEqual({ ok: true, value: { items: [] } });
    const bl = await blockList(t.env, A(), {});
    if (!bl.ok) throw new Error(bl.code);
    expect(BlockListResponse.parse(bl.value).items.map((b) => b.playerId)).toEqual([PLAYER_B]);
    // B checks their own block list: B does NOT SEE and CANNOT REMOVE the block on A's side.
    expect(await blockList(t.env, B(), {})).toEqual({ ok: true, value: { items: [] } });
    expect(await blockRemove(t.env, B(), { playerId: PLAYER_A })).toEqual({ ok: true, value: undefined });
    expect(await t.db.get(`players/${PLAYER_A}/blocks/${PLAYER_B}`)).toBeDefined();
    expect(await blockRemove(t.env, A(), {})).toMatchObject({ code: "bad_request" });
    expect(await blockRemove(t.env, A(), { playerId: PLAYER_B })).toEqual({ ok: true, value: undefined });
    expect(await t.db.get(`players/${PLAYER_A}/blocks/${PLAYER_B}`)).toBeUndefined();
    expect(await blockRemove(t.env, { ...A(), appCheck: false }, { playerId: PLAYER_B })).toMatchObject({ code: "app_check_required" });
  });

  it("onay geri cekilince bekleyen istekler duser ve acik ebeveyn kodlari kullanilamaz olur; mevcut arkadasliklar kalir", async () => {
    const t = await world();
    await makeFriends(t, PLAYER_A, "z-z-z");
    await pending(t, "fr1");
    await t.db.set("friendRequests/fr2", { fromPlayerId: PLAYER_A, toPlayerId: PLAYER_B, via: "code", state: "pending_parent", parentOk: { from: false, to: false }, createdAt: 1, expiresAt: t.clock.nowMs() + 1000 } satisfies FriendRequestDoc);
    const code = await parentCodeCreate(t.env, A(), { requestId: rid() });
    if (!code.ok) throw new Error(code.code);
    expect(await consentRevoke(t.env, { uid: UA, playerId: PLAYER_A })).toEqual({ ok: true, value: undefined });
    expect((await t.db.get<FriendRequestDoc>("friendRequests/fr1"))?.state).toBe("declined");
    expect((await t.db.get<FriendRequestDoc>("friendRequests/fr2"))?.state).toBe("declined");
    expect((await t.db.query("parentCodes", [{ field: "playerId", op: "==", value: PLAYER_A }])).every((c) => (c.data as { used: boolean }).used)).toBe(true);
    expect(await t.db.get(`players/${PLAYER_A}/friends/z-z-z`)).toBeDefined();
  });
});

describe("sikayet: 13 altinda serbest not yok", () => {
  it("kids kipinde yetiskin beyan eden profilin notu da saklanmaz (gecerli bant 13 alti); karma kipte yetiskin notu saklanir", async () => {
    for (const [mode, kept] of [["kids", false], ["mixed", true]] as const) {
      const t = makeEnv({ audienceMode: mode });
      await seedPlayer(t, { uid: UA, pid: PLAYER_A, ageBand: "adult", features: ["friendsVisit"] });
      await seedPlayer(t, { uid: UB, pid: PLAYER_B, ageBand: "adult", features: ["friendsVisit"] });
      const r = await report(t.env, A(), { requestId: rid(), targetType: "profile", targetId: PLAYER_B, category: "bothering", note: "rahatsiz ediyor" });
      if (!r.ok) throw new Error(r.code);
      const doc = await t.db.get<ReportDoc>(`reports/${r.value.id}`);
      expect(doc?.note ?? null).toBe(kept ? "rahatsiz ediyor" : null);
    }
    const t = makeEnv();
    await seedPlayer(t, { uid: UA, pid: PLAYER_A, ageBand: "under_13", features: ["friendsVisit"] });
    await t.db.set("reports/x1", { reporterPid: PLAYER_A, targetType: "profile", targetId: PLAYER_B, category: "offensive", note: "serbest", createdAt: 1 } satisfies ReportDoc);
    await onReportCreated(t.env, "x1");
    expect((await t.db.get<ReportDoc>("reports/x1"))?.note).toBeNull();
  });
});

describe("veri haklari: inceleme, silme", () => {
  async function world(): Promise<TestEnv> {
    const t = makeEnv();
    await seedPlayer(t, { uid: UA, pid: PLAYER_A, ageBand: "under_13", features: ["friendsVisit", "cloudSave"] });
    await seedPlayer(t, { uid: UB, pid: PLAYER_B, ageBand: "under_13", features: ["friendsVisit"] });
    await makeFriends(t, PLAYER_A, PLAYER_B);
    return t;
  }

  it("dataSummary: yalnizca sayilar ve kendi karti; onay geri cekilmis olsa bile calisir; yabanci/App Check/biçim", async () => {
    const t = await world();
    await t.db.set("visits/v1", { visitorId: PLAYER_A, hostId: PLAYER_B, snapshotVer: 1, at: 1 });
    await t.db.set("reactions/r1", { fromPlayerId: PLAYER_B, toPlayerId: PLAYER_A, stickerId: "social.sticker.heart_01", cell: 1, state: "new", createdAt: 1 });
    await t.db.set("reports/rp1", { reporterPid: PLAYER_A, targetType: "profile", targetId: PLAYER_B, category: "other", createdAt: 1 });
    await t.db.set(`players/${PLAYER_A}/blocks/zz`, { at: 1 });
    const r = await dataSummary(t.env, A(), {});
    if (!r.ok) throw new Error(r.code);
    const s = DataSummaryResponse.parse(r.value);
    expect(s.counts).toEqual({ friends: 1, pendingRequests: 0, blocked: 1, visitsMade: 1, stickersReceived: 1, reportsFiled: 1, plansPublished: 0, backups: 0 });
    expect(s.profile.ageBand).toBe("under_13");
    expect(s.consent).toMatchObject({ state: "granted", features: { friendsVisit: true, cloudSave: true } });
    expect(JSON.stringify(s)).not.toContain(PLAYER_B);
    await consentRevoke(t.env, { uid: UA, playerId: PLAYER_A });
    expect((await dataSummary(t.env, A(), {}))).toMatchObject({ ok: true });
    expect(await dataSummary(t.env, caller("baska", PLAYER_A), {})).toMatchObject({ code: "not_owner" });
    expect(await dataSummary(t.env, { ...A(), appCheck: false }, {})).toMatchObject({ code: "app_check_required" });
    expect(await dataSummary(t.env, A(), { x: 1 })).toMatchObject({ code: "bad_request" });
  });

  it("dataSummary yedek sayisi: gecmis + cakisma dosyalari", async () => {
    const t = await world();
    const bytes = fullSaveBytes({ playerId: PLAYER_A, deviceId: DEVICE_1, seq: 1, createdAt: 1 }, 1);
    await t.db.set(`players/${PLAYER_A}/private/save`, { history: [{ seq: 1, deviceId: DEVICE_1, storagePath: storagePaths.history(PLAYER_A, 1) }, { seq: 2, deviceId: DEVICE_1, storagePath: storagePaths.history(PLAYER_A, 2) }] });
    await t.blobs.put(storagePaths.conflict(PLAYER_A, DEVICE_1, 3), bytes, "application/x-minik-island");
    const r = await dataSummary(t.env, A(), {});
    if (!r.ok) throw new Error(r.code);
    expect(r.value.counts.backups).toBe(3);
    expect(r.value.hasCloudSave).toBe(true);
  });

  it("accountDelete: 30 gun pencere; bekleyen silme varken ikinci istek AYNI pencereyi doner; tetikleyici ayni belgeyi ikinci kez islemez", async () => {
    const t = await world();
    const first = await accountDelete(t.env, A(), { requestId: "del-00001" });
    if (!first.ok) throw new Error(first.code);
    expect(first.value.executeAfter).toBe(t.clock.nowMs() + 30 * 86_400_000);
    t.clock.advance(3_600_000);
    expect(await accountDelete(t.env, A(), { requestId: "del-00002" })).toEqual(first);
    expect(await t.db.get("deletionRequests/del-00002")).toBeUndefined();
    // The trigger reruns the same document: the window does not shift, the rate limit is not spent.
    const again = await onDeletionRequested(t.env, "del-00001");
    expect(again).toEqual({ ok: true, value: { executeAfter: first.value.executeAfter } });
    expect((await t.db.get<DeletionRequestDoc>("deletionRequests/del-00001"))?.executeAfter).toBe(first.value.executeAfter);
    // Profile hidden; dataSummary / pairing closed.
    expect((await t.db.get<PlayerDoc>(`players/${PLAYER_A}`))?.deleted).toBe(true);
    expect(await dataSummary(t.env, A(), {})).toMatchObject({ code: "not_owner" });
    // Undo: within the window; afterwards a new deletion can be requested.
    expect(await deletionCancel(t.env, A(), "del-00001")).toEqual({ ok: true, value: undefined });
    expect((await t.db.get<PlayerDoc>(`players/${PLAYER_A}`))?.deleted).toBe(false);
    const second = await accountDelete(t.env, A(), { requestId: "del-00003" });
    expect(second).toMatchObject({ ok: true, value: { requestId: "del-00003" } });
  });

  it("accountDelete: App Check, biçim, hesap", async () => {
    const t = await world();
    expect(await accountDelete(t.env, { ...A(), appCheck: false }, { requestId: "del-00001" })).toMatchObject({ code: "app_check_required" });
    expect(await accountDelete(t.env, A(), {})).toMatchObject({ code: "bad_request_id" });
    expect(await accountDelete(t.env, A(), { requestId: "kisa" })).toMatchObject({ code: "bad_request_id" });
    expect(await accountDelete(t.env, A(), { requestId: "del-00001", playerId: PLAYER_A })).toMatchObject({ code: "bad_request" });
    expect(await accountDelete(t.env, caller("hesapsiz", null), { requestId: "del-00001" })).toMatchObject({ code: "no_account" });
  });
});

describe("bulut yedegi yetkisi", () => {
  it("backupList / backupRestore bulut kaydi onayi ister (onay geri cekilince kapanir); yabanci profilin yedegi geri yuklenemez", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: UA, pid: PLAYER_A, features: ["cloudSave"] });
    await seedPlayer(t, { uid: UB, pid: PLAYER_B, features: ["cloudSave"] });
    const bytes = fullSaveBytes({ playerId: PLAYER_A, deviceId: DEVICE_1, seq: 3, createdAt: 1 }, 1);
    await t.blobs.put(storagePaths.history(PLAYER_A, 3), bytes, "application/x-minik-island");
    await t.db.set(`players/${PLAYER_A}/private/save`, { history: [{ seq: 3, deviceId: DEVICE_1, storagePath: storagePaths.history(PLAYER_A, 3) }] });
    const list = await backupList(t.env, A());
    if (!list.ok) throw new Error(list.code);
    expect(list.value.items.map((i) => i.id)).toEqual(["history/3"]);
    expect(await backupRestore(t.env, A(), { id: "history/3" })).toEqual({ ok: true, value: { path: storagePaths.history(PLAYER_A, 3) } });
    // Another account's profile: this backup is not on their own profile.
    expect(await backupRestore(t.env, B(), { id: "history/3" })).toMatchObject({ code: "not_found" });
    expect(await backupRestore(t.env, caller(UB, PLAYER_A), { id: "history/3" })).toMatchObject({ code: "not_owner" });
    expect(await backupRestore(t.env, { ...A(), appCheck: false }, { id: "history/3" })).toMatchObject({ code: "app_check_required" });
    // Stop online: consent is withdrawn -> listing and restore close.
    await consentRevoke(t.env, { uid: UA, playerId: PLAYER_A });
    expect(await backupList(t.env, A())).toMatchObject({ code: "consent_required" });
    expect(await backupRestore(t.env, A(), { id: "history/3" })).toMatchObject({ code: "consent_required" });
    // Cloud save is off but another scope is on: still closed.
    await t.db.set(`accounts/${UB}/consents/${PLAYER_B}`, { state: "granted", features: { friendsVisit: true }, policyVersion: "1", method: "test", at: 1 } satisfies ConsentDoc);
    expect(await backupList(t.env, B())).toMatchObject({ code: "consent_required" });
  });
});
