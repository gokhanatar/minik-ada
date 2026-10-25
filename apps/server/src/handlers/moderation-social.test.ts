import { describe, expect, it } from "vitest";
import { MS, PAIRING, STICKER_IDS } from "../config";
import { caller, DEVICE_1, makeEnv, makeFriends, PLAYER_A, PLAYER_B, rid, seedPlayer, type TestEnv } from "../testing/fixtures";
import type { FriendDoc, FriendRequestDoc, IslandMetaDoc, ModerationQueueItem, PublishedPlanDoc, ReactionDoc, ReportDoc } from "../types";
import { buildQueueDoc } from "../shared/moderation-queue";
import { APPEAL_COOLDOWN_MS, moderationBlockUser, moderationDecide, moderationResolveAppeal, onReportCreated } from "./moderation";
import { friendRemove, friendResolve, onReactionCreated, onVisitCreated, pairingConfirm, pairingCreate, pairingRedeem, parentCodeCreate, parentCodeRedeem, formatParentCode, CODE_ALPHABET } from "./social";

const PLAYER_C = "7d3e4cbf-2b5f-4c9d-9e33-4a0b8f6c3d92";
const PLAYER_D = "8e4f5dc0-3c60-4dae-8f44-5b1c9a7d4ea3";
const PLAYER_E = "9f506ed1-4d71-4ebf-9a55-6c2dab8e5fb4";

async function addReport(t: TestEnv, id: string, reporter: string, targetType: ReportDoc["targetType"], targetId: string): Promise<void> {
  await t.db.set(`reports/${id}`, { reporterPid: reporter, targetType, targetId, category: "offensive", createdAt: t.clock.nowMs() } satisfies ReportDoc);
}

describe("sikayet hatti", () => {
  async function world(): Promise<TestEnv> {
    const t = makeEnv();
    await seedPlayer(t, { uid: "u-host", pid: PLAYER_A, features: ["friendsVisit"] });
    for (const [uid, pid] of [["u-b", PLAYER_B], ["u-c", PLAYER_C], ["u-d", PLAYER_D]] as const) await seedPlayer(t, { uid, pid, features: ["friendsVisit"] });
    await t.db.set(`islands/${PLAYER_A}`, { snapshotVer: 1, storagePath: "s", visibility: "friends", status: "approved", contentVersion: "1.0.0", publishedAt: 1 } satisfies IslandMetaDoc);
    return t;
  }

  it("arkadas adasi: tek sikayet kuyruga duser (oncelikli), icerik gizlenmez; sikayet edenin gozunden hemen gizlenir", async () => {
    const t = await world();
    await addReport(t, "r1", PLAYER_B, "island", `${PLAYER_A}:1`);
    expect(await onReportCreated(t.env, "r1")).toBe("queued");
    const q = await t.db.query<ModerationQueueItem>("moderationQueue");
    expect(q).toHaveLength(1);
    expect(q[0]!.data).toMatchObject({ priority: "P1", kind: "snapshot", status: "reported", audience: "friends", reportCount: 1, state: "open", ownerId: PLAYER_A, reason: "reports" });
    expect((await t.db.get<IslandMetaDoc>(`islands/${PLAYER_A}`))?.status).toBe("approved");
    expect(await t.db.query(`players/${PLAYER_B}/hidden`)).toHaveLength(1);
  });
  it("ayni sikayet tekrar islenmez; gecersiz/bilinmeyen sikayet silinir", async () => {
    const t = await world();
    await addReport(t, "r1", PLAYER_B, "island", `${PLAYER_A}:1`);
    await onReportCreated(t.env, "r1");
    expect(await onReportCreated(t.env, "r1")).toBe("ignored");
    await t.db.set("reports/bad", { reporterPid: PLAYER_B, targetType: "island", targetId: "x", category: "SERBEST METIN", createdAt: 1 });
    expect(await onReportCreated(t.env, "bad")).toBe("ignored");
    expect(await t.db.get("reports/bad")).toBeUndefined();
    await t.db.set("reports/ghost", { reporterPid: "yok", targetType: "island", targetId: "x", category: "other", createdAt: 1 });
    expect(await onReportCreated(t.env, "ghost")).toBe("ignored");
  });
  it("cocuk profili serbest not yazamaz (not silinir)", async () => {
    const t = await world();
    await t.db.set("reports/n1", { reporterPid: PLAYER_B, targetType: "profile", targetId: PLAYER_A, category: "bothering", note: "serbest", createdAt: 1 });
    await onReportCreated(t.env, "n1");
    expect((await t.db.get<ReportDoc>("reports/n1"))?.note).toBeNull();
  });
  it("herkese acik plan: 3 farkli guvenilir sikayetci -> otomatik gizleme; ayni aileden 3 sikayet -> yalnizca kuyruk", async () => {
    const t = await world();
    await t.db.set("publishedBlueprints/p1", { ownerId: PLAYER_A, planId: "p1", name: { text: "Ada" }, nameStatus: "approved", storagePath: "x", hash: "h", budget: { parts: 1, flat: 1 }, status: "approved", audience: "public", publishedAt: 1 } satisfies PublishedPlanDoc);
    await addReport(t, "r1", PLAYER_B, "plan", "p1");
    await addReport(t, "r2", PLAYER_C, "plan", "p1");
    expect(await onReportCreated(t.env, "r1")).toBe("queued");
    expect(await onReportCreated(t.env, "r2")).toBe("queued");
    await addReport(t, "r3", PLAYER_D, "plan", "p1");
    expect(await onReportCreated(t.env, "r3")).toBe("hidden");
    expect((await t.db.get<PublishedPlanDoc>("publishedBlueprints/p1"))?.status).toBe("hidden");

    const fam = await world();
    await fam.db.set("publishedBlueprints/p1", { ownerId: PLAYER_A, planId: "p1", name: {}, nameStatus: "approved", storagePath: "x", hash: "h", budget: { parts: 1, flat: 1 }, status: "approved", audience: "public", publishedAt: 1 } satisfies PublishedPlanDoc);
    await fam.db.update(`players/${PLAYER_C}`, { ownerUid: "u-b" });
    await fam.db.update(`players/${PLAYER_D}`, { ownerUid: "u-b" });
    for (const [i, pid] of [PLAYER_B, PLAYER_C, PLAYER_D].entries()) {
      await addReport(fam, `f${i}`, pid, "plan", "p1");
      await onReportCreated(fam.env, `f${i}`);
    }
    expect((await fam.db.get<PublishedPlanDoc>("publishedBlueprints/p1"))?.status).toBe("approved");
  });
  it("agir kategori (plan adi suzgecte agir): tek guvenilir sikayet gizler", async () => {
    const t = await world();
    await t.db.set("publishedBlueprints/p2", { ownerId: PLAYER_A, planId: "p2", name: { text: "Yazbana" }, nameStatus: "approved", storagePath: "x", hash: "h", budget: { parts: 1, flat: 1 }, status: "approved", audience: "friends", publishedAt: 1 } satisfies PublishedPlanDoc);
    await addReport(t, "s1", PLAYER_B, "plan", "p2");
    expect(await onReportCreated(t.env, "s1")).toBe("hidden");
  });
  it("sikayetci basina gunde 10 sinir", async () => {
    const t = await world();
    let last = "";
    for (let i = 0; i < 11; i++) {
      await addReport(t, `x${i}`, PLAYER_B, "profile", PLAYER_A);
      last = await onReportCreated(t.env, `x${i}`);
    }
    expect(last).toBe("ignored");
  });
  it("moderator karari: yalnizca moderator; onay haksiz sikayeti duzeltir (icerik geri acilir, isabet puani)", async () => {
    const t = await world();
    await t.db.set("publishedBlueprints/p3", { ownerId: PLAYER_A, planId: "p3", name: { text: "Ada" }, nameStatus: "approved", storagePath: "x", hash: "h", budget: { parts: 1, flat: 1 }, status: "hidden", audience: "friends", publishedAt: 1 } satisfies PublishedPlanDoc);
    await t.db.set("moderationQueue/q1", buildQueueDoc({ targetType: "plan", targetId: "p3", ownerId: PLAYER_A, reason: "reports", high: true, ownerAgeBand: "under_13", audience: "friends", nowMs: 1 }));
    await addReport(t, "r1", PLAYER_B, "plan", "p3");
    expect(await moderationDecide(t.env, caller("u-b", PLAYER_B), { queueId: "q1", decision: "approve", rule: "ok" })).toMatchObject({ code: "moderator_required" });
    const mod = caller("mod1", null, { moderator: true });
    expect(await moderationDecide(t.env, { ...mod, appCheck: false }, { queueId: "q1", decision: "approve", rule: "ok" })).toMatchObject({ code: "app_check_required" });
    expect(await moderationDecide(t.env, mod, { queueId: "q1", decision: "approve", rule: "yanlis-alarm" })).toEqual({ ok: true, value: { status: "approved" } });
    expect((await t.db.get<PublishedPlanDoc>("publishedBlueprints/p3"))?.status).toBe("approved");
    expect(await t.db.get(`players/${PLAYER_B}/private/reportStats`)).toEqual({ approved: 0, total: 1 });
    expect(await moderationDecide(t.env, mod, { queueId: "q1", decision: "reject", rule: "x" })).toMatchObject({ code: "already_decided" });
    expect(await t.db.query("moderationDecisions")).toHaveLength(1);
  });
  it("agir ihlal: gizler, yaptirim sayaci artar, sikayet dogrulanir; island onayi bekleyen surumu terfi ettirir", async () => {
    const t = await world();
    await t.db.set("moderationQueue/q2", buildQueueDoc({ targetType: "island", targetId: `${PLAYER_A}:2`, ownerId: PLAYER_A, reason: "public_submit", ownerAgeBand: "adult", audience: "friends", nowMs: 1 }));
    await t.db.update(`islands/${PLAYER_A}`, { pendingVer: 2, status: "pending" });
    const mod = caller("mod1", null, { moderator: true });
    expect(await moderationDecide(t.env, mod, { queueId: "q2", decision: "approve", rule: "ok" })).toMatchObject({ ok: true });
    expect(await t.db.get<IslandMetaDoc>(`islands/${PLAYER_A}`)).toMatchObject({ snapshotVer: 2, status: "approved", pendingVer: null });
    await t.db.set("moderationQueue/q3", buildQueueDoc({ targetType: "profile", targetId: PLAYER_A, ownerId: PLAYER_A, reason: "severe_report", high: true, ownerAgeBand: "under_13", audience: "friends", nowMs: 1 }));
    await moderationDecide(t.env, mod, { queueId: "q3", decision: "severe", rule: "csam" });
    expect(await t.db.get(`players/${PLAYER_A}/private/sanctions`)).toMatchObject({ count: 1 });
  });
});

describe("arkadaslik: yalnizca QR / ebeveyn kodu", () => {
  async function world(): Promise<TestEnv> {
    const t = makeEnv();
    await seedPlayer(t, { uid: "u-a", pid: PLAYER_A, features: ["friendsVisit"] });
    await seedPlayer(t, { uid: "u-b", pid: PLAYER_B, features: ["friendsVisit"] });
    return t;
  }
  const A = (_t: TestEnv) => caller("u-a", PLAYER_A);
  const B = (_t: TestEnv) => caller("u-b", PLAYER_B);

  it("QR akisi: olustur -> tara -> eslesme isaretini sec -> iki ebeveyn onayi -> iki tarafta active", async () => {
    const t = await world();
    const p = await pairingCreate(t.env, A(t), { requestId: rid() });
    if (!p.ok) throw new Error(p.code);
    const stored = await t.db.get<{ tokenHash: string }>(`pairings/${p.value.pairingId}`);
    expect(JSON.stringify(stored)).not.toContain(p.value.token);
    const red = await pairingRedeem(t.env, B(t), { requestId: rid(), pairingId: p.value.pairingId, token: p.value.token });
    if (!red.ok) throw new Error(red.code);
    const cf = await pairingConfirm(t.env, A(t), { requestId: rid(), pairingId: p.value.pairingId, mark: red.value.mark });
    if (!cf.ok) throw new Error(cf.code);
    expect((await t.db.get<FriendRequestDoc>(`friendRequests/${cf.value.requestId}`))?.state).toBe("pending_parent");
    expect(await t.db.get(`players/${PLAYER_A}/friends/${PLAYER_B}`)).toBeUndefined();
    const first = await friendResolve(t.env, A(t), { requestId: cf.value.requestId, approve: true });
    expect(first).toEqual({ ok: true, value: { state: "pending_parent" } });
    expect(await friendResolve(t.env, B(t), { requestId: cf.value.requestId, approve: true })).toEqual({ ok: true, value: { state: "active" } });
    expect(await t.db.get<FriendDoc>(`players/${PLAYER_A}/friends/${PLAYER_B}`)).toMatchObject({ status: "active", addedVia: "qr" });
    expect(await t.db.get<FriendDoc>(`players/${PLAYER_B}/friends/${PLAYER_A}`)).toMatchObject({ status: "active" });
  });
  it("belirtec 120 sn sonra gecersiz; yanlis belirtec, kendisiyle eslesme, tek kullanimlik, yanlis isaret", async () => {
    const t = await world();
    const p = await pairingCreate(t.env, A(t), { requestId: rid() });
    if (!p.ok) throw new Error(p.code);
    expect(await pairingRedeem(t.env, B(t), { requestId: rid(), pairingId: p.value.pairingId, token: "yanlis" })).toMatchObject({ code: "pairing_invalid" });
    expect(await pairingRedeem(t.env, A(t), { requestId: rid(), pairingId: p.value.pairingId, token: p.value.token })).toMatchObject({ code: "self_pairing" });
    const red = await pairingRedeem(t.env, B(t), { requestId: rid(), pairingId: p.value.pairingId, token: p.value.token });
    if (!red.ok) throw new Error(red.code);
    // Tek kullanimlik: ikinci tarama basarisiz.
    await seedPlayer(t, { uid: "u-c", pid: PLAYER_C, features: ["friendsVisit"] });
    expect(await pairingRedeem(t.env, caller("u-c", PLAYER_C), { requestId: rid(), pairingId: p.value.pairingId, token: p.value.token })).toMatchObject({ code: "pairing_invalid" });
    const wrong = red.value.mark.map((m) => (m + 1) % 12) as [number, number, number];
    expect(await pairingConfirm(t.env, A(t), { requestId: rid(), pairingId: p.value.pairingId, mark: wrong })).toMatchObject({ code: "mark_mismatch" });
    t.clock.advance(PAIRING.tokenTtlMs + 1);
    expect(await pairingConfirm(t.env, A(t), { requestId: rid(), pairingId: p.value.pairingId, mark: red.value.mark })).toMatchObject({ code: "pairing_expired" });
    const late = await pairingCreate(t.env, A(t), { requestId: rid() });
    if (!late.ok) throw new Error(late.code);
    t.clock.advance(PAIRING.tokenTtlMs + 1);
    expect(await pairingRedeem(t.env, B(t), { requestId: rid(), pairingId: late.value.pairingId, token: late.value.token })).toMatchObject({ code: "pairing_expired" });
  });
  it("onay (friendsVisit) olmadan eslesme baslatilamaz; yabanci istek yolu yok", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: "u-a", pid: PLAYER_A, features: [] });
    expect(await pairingCreate(t.env, A(t), { requestId: rid() })).toMatchObject({ code: "consent_required" });
    expect(await parentCodeCreate(t.env, A(t), { requestId: rid() })).toMatchObject({ code: "consent_required" });
  });
  it("ebeveyn kodu: 8 karakter, 31 harflik alfabe; kullanilinca biter; 48 saat; saatte 5 deneme", async () => {
    const t = await world();
    const c = await parentCodeCreate(t.env, A(t), { requestId: rid() });
    if (!c.ok) throw new Error(c.code);
    expect(c.value.code).toHaveLength(PAIRING.parentCodeLength);
    expect([...c.value.code].every((ch) => CODE_ALPHABET.includes(ch))).toBe(true);
    expect(CODE_ALPHABET).toHaveLength(31);
    expect(formatParentCode(new Uint8Array(8))).toBe("AAAAAAAA");
    for (let i = 0; i < 4; i++) expect(await parentCodeRedeem(t.env, B(t), { requestId: rid(), code: "ZZZZZZZZ" })).toMatchObject({ code: "code_invalid" });
    const ok1 = await parentCodeRedeem(t.env, B(t), { requestId: rid(), code: c.value.code.toLowerCase() });
    expect(ok1.ok).toBe(true);
    // 5 deneme doldu.
    expect(await parentCodeRedeem(t.env, B(t), { requestId: rid(), code: c.value.code })).toMatchObject({ code: "rate_limited" });
    t.clock.advance(MS.hour + 1);
    expect(await parentCodeRedeem(t.env, B(t), { requestId: rid(), code: c.value.code })).toMatchObject({ code: "code_invalid" });
    const late = await parentCodeCreate(t.env, A(t), { requestId: rid() });
    if (!late.ok) throw new Error(late.code);
    t.clock.advance(PAIRING.parentCodeTtlMs + 1);
    expect(await parentCodeRedeem(t.env, B(t), { requestId: rid(), code: late.value.code })).toMatchObject({ code: "code_invalid" });
  });
  it("engellenen profille eslesme kapali; ebeveyn reddi sessiz (declined); taraf olmayan onaylayamaz", async () => {
    const t = await world();
    await makeFriends(t, PLAYER_A, PLAYER_B);
    await friendRemove(t.env, A(t), { friendId: PLAYER_B, block: true });
    expect(await t.db.get(`players/${PLAYER_A}/friends/${PLAYER_B}`)).toBeUndefined();
    expect(await t.db.get(`players/${PLAYER_B}/friends/${PLAYER_A}`)).toBeUndefined();
    const c = await parentCodeCreate(t.env, A(t), { requestId: rid() });
    if (!c.ok) throw new Error(c.code);
    expect(await parentCodeRedeem(t.env, B(t), { requestId: rid(), code: c.value.code })).toMatchObject({ code: "code_invalid" });
    const w = await world();
    const code = await parentCodeCreate(w.env, A(w), { requestId: rid() });
    if (!code.ok) throw new Error(code.code);
    const rr = await parentCodeRedeem(w.env, B(w), { requestId: rid(), code: code.value.code });
    if (!rr.ok) throw new Error(rr.code);
    await seedPlayer(w, { uid: "u-x", pid: PLAYER_E, features: ["friendsVisit"] });
    expect(await friendResolve(w.env, caller("u-x", PLAYER_E), { requestId: rr.value.requestId, approve: true })).toMatchObject({ code: "not_party" });
    expect(await friendResolve(w.env, B(w), { requestId: rr.value.requestId, approve: false })).toEqual({ ok: true, value: { state: "declined" } });
    expect(await friendResolve(w.env, A(w), { requestId: rr.value.requestId, approve: true })).toMatchObject({ code: "request_invalid" });
    expect(await w.db.get(`players/${PLAYER_A}/friends/${PLAYER_B}`)).toBeUndefined();
  });
  it("suresi dolan istek onaylanamaz", async () => {
    const t = await world();
    const c = await parentCodeCreate(t.env, A(t), { requestId: rid() });
    if (!c.ok) throw new Error(c.code);
    const rr = await parentCodeRedeem(t.env, B(t), { requestId: rid(), code: c.value.code });
    if (!rr.ok) throw new Error(rr.code);
    t.clock.advance(PAIRING.requestTtlMs + 1);
    expect(await friendResolve(t.env, A(t), { requestId: rr.value.requestId, approve: true })).toEqual({ ok: true, value: { state: "expired" } });
    expect(await t.db.get(`players/${PLAYER_A}/friends/${PLAYER_B}`)).toBeUndefined();
  });
  it("arkadas tavani (cocuk 50)", async () => {
    const t = await world();
    for (let i = 0; i < 50; i++) await t.db.set(`players/${PLAYER_A}/friends/f${i}`, { playerId: `f${i}`, addedVia: "qr", status: "active", at: 1 } satisfies FriendDoc);
    const c = await parentCodeCreate(t.env, A(t), { requestId: rid() });
    if (!c.ok) throw new Error(c.code);
    expect(await parentCodeRedeem(t.env, B(t), { requestId: rid(), code: c.value.code })).toMatchObject({ code: "friend_cap" });
  });
});

describe("cikartma ve ziyaret tetikleyicileri", () => {
  async function world(): Promise<TestEnv> {
    const t = makeEnv();
    await seedPlayer(t, { uid: "u-a", pid: PLAYER_A, features: ["friendsVisit", "receiveStickers"] });
    await seedPlayer(t, { uid: "u-b", pid: PLAYER_B, features: ["friendsVisit"] });
    await makeFriends(t, PLAYER_A, PLAYER_B);
    return t;
  }
  const react = async (t: TestEnv, id: string, o: Partial<ReactionDoc> = {}): Promise<void> => {
    await t.db.set(`reactions/${id}`, { fromPlayerId: PLAYER_B, toPlayerId: PLAYER_A, stickerId: STICKER_IDS[0], cell: 5, state: "new", createdAt: t.clock.nowMs(), ...o } satisfies ReactionDoc);
  };

  it("gecerli cikartma kalir ve createdAtMs eklenir", async () => {
    const t = await world();
    await react(t, "c1");
    expect(await onReactionCreated(t.env, "c1")).toBe("kept");
    expect((await t.db.get<ReactionDoc>("reactions/c1"))?.createdAtMs).toBe(t.clock.nowMs());
  });
  it("kapali kume disi kimlik, arkadas olmayan, onay kapali, engelli gonderen -> silinir", async () => {
    const t = await world();
    await react(t, "c1", { stickerId: "social.sticker.rude_01" });
    expect(await onReactionCreated(t.env, "c1")).toBe("removed");
    await seedPlayer(t, { uid: "u-c", pid: PLAYER_C, features: ["friendsVisit"] });
    await react(t, "c2", { fromPlayerId: PLAYER_C });
    expect(await onReactionCreated(t.env, "c2")).toBe("removed");
    await t.db.update(`accounts/u-a/consents/${PLAYER_A}`, { features: { friendsVisit: true, receiveStickers: false } });
    await react(t, "c3");
    expect(await onReactionCreated(t.env, "c3")).toBe("removed");
    await t.db.update(`accounts/u-a/consents/${PLAYER_A}`, { features: { friendsVisit: true, receiveStickers: true } });
    await t.db.set(`players/${PLAYER_A}/blocks/${PLAYER_B}`, { at: 1 });
    await react(t, "c4");
    expect(await onReactionCreated(t.env, "c4")).toBe("removed");
  });
  it("ayni ziyaretci ayni adaya 24 saatte en cok 3 cikartma", async () => {
    const t = await world();
    const results: string[] = [];
    for (let i = 0; i < 4; i++) {
      await react(t, `k${i}`);
      results.push(await onReactionCreated(t.env, `k${i}`));
    }
    expect(results).toEqual(["kept", "kept", "kept", "removed"]);
    t.clock.advance(MS.day + 1);
    await react(t, "k9");
    expect(await onReactionCreated(t.env, "k9")).toBe("kept");
  });
  it("ada basina 40 saklanir: dolunca en eski duser", async () => {
    const t = await world();
    for (let i = 0; i < 40; i++) await t.db.set(`reactions/old${i}`, { fromPlayerId: PLAYER_B, toPlayerId: PLAYER_A, stickerId: STICKER_IDS[1], cell: 1, state: "new", createdAt: 1, createdAtMs: i + 1 } satisfies ReactionDoc);
    await react(t, "newest");
    expect(await onReactionCreated(t.env, "newest")).toBe("kept");
    expect(await t.db.get("reactions/old0")).toBeUndefined();
    expect(await t.db.query("reactions", [{ field: "toPlayerId", op: "==", value: PLAYER_A }])).toHaveLength(40);
  });
  it("ziyaret kaydi yalnizca aktif arkadas icin tutulur", async () => {
    const t = await world();
    await t.db.set("visits/v1", { visitorId: PLAYER_B, hostId: PLAYER_A, snapshotVer: 1, at: t.clock.nowMs() });
    expect(await onVisitCreated(t.env, "v1")).toBe("kept");
    await t.db.set("visits/v2", { visitorId: PLAYER_C, hostId: PLAYER_A, snapshotVer: 1, at: t.clock.nowMs() });
    expect(await onVisitCreated(t.env, "v2")).toBe("removed");
    expect(await t.db.get("visits/v2")).toBeUndefined();
  });
  it("cihaz kimligi sabiti kullanilmadi (derleme koruması)", () => {
    expect(DEVICE_1).toHaveLength(36);
  });
});

describe("moderasyon araci sozlesmesi (apps/admin)", () => {
  async function pending(): Promise<TestEnv> {
    const t = makeEnv();
    await seedPlayer(t, { uid: "u-a", pid: PLAYER_A });
    await t.db.set("publishedBlueprints/pp", { ownerId: PLAYER_A, planId: "pp", name: {}, nameStatus: "pending", storagePath: "x", hash: "h", budget: { parts: 1, flat: 1 }, status: "pending", audience: "public", publishedAt: 1 } satisfies PublishedPlanDoc);
    await t.db.set("moderationQueue/pp1", buildQueueDoc({ targetType: "plan", targetId: "pp", ownerId: PLAYER_A, reason: "public_submit", ownerAgeBand: "under_13", audience: "friends", nowMs: 1 }));
    return t;
  }
  it("itemId/hide/rejectCategory kabul edilir; denetim gunlugu ve itiraz kaydi yazilir; itiraz farkli kisi + sogutma ister", async () => {
    const t = await pending();
    const m1 = caller("mod1", null, { moderator: true });
    const m2 = caller("mod2", null, { moderator: true });
    expect(await moderationDecide(t.env, m1, { itemId: "pp1", decision: "reject", rejectCategory: "offensive" })).toEqual({ ok: true, value: { status: "rejected" } });
    expect((await t.db.query("auditLog"))[0]?.data).toMatchObject({ actorUid: "mod1", action: "decide:reject", itemId: "pp1", rule: "offensive" });
    expect(await t.db.get("appeals/pp1")).toMatchObject({ status: "open", firstReviewerUid: "mod1", ownerId: PLAYER_A });
    expect(await moderationResolveAppeal(t.env, caller("u", null), { appealId: "pp1", outcome: "overturned" })).toMatchObject({ code: "moderator_required" });
    expect(await moderationResolveAppeal(t.env, m1, { appealId: "pp1", outcome: "overturned" })).toMatchObject({ code: "same_reviewer" });
    expect(await moderationResolveAppeal(t.env, m2, { appealId: "pp1", outcome: "overturned" })).toMatchObject({ code: "cooldown" });
    t.clock.advance(APPEAL_COOLDOWN_MS + 1);
    expect(await moderationResolveAppeal(t.env, m2, { appealId: "pp1", outcome: "overturned" })).toEqual({ ok: true, value: { ok: true } });
    expect((await t.db.get<PublishedPlanDoc>("publishedBlueprints/pp"))?.status).toBe("approved");
    expect(await moderationResolveAppeal(t.env, m2, { appealId: "pp1", outcome: "upheld" })).toMatchObject({ code: "already_decided" });
  });
  it("hide = agir ihlal; moderationBlockUser profili gizler ve gunluge yazar", async () => {
    const t = await pending();
    const m = caller("mod1", null, { moderator: true });
    expect(await moderationDecide(t.env, m, { itemId: "pp1", decision: "hide" })).toMatchObject({ ok: true, value: { status: "hidden" } });
    expect(await moderationBlockUser(t.env, m, { userId: PLAYER_A, reason: "tekrar" })).toEqual({ ok: true, value: { ok: true } });
    expect(await t.db.get(`players/${PLAYER_A}`)).toMatchObject({ visibility: "private", flags: { blocked: true } });
    expect(await t.db.get(`profiles/${PLAYER_A}`)).toMatchObject({ hidden: true });
    expect(await moderationBlockUser(t.env, caller("u", PLAYER_A), { userId: PLAYER_A, reason: "x" })).toMatchObject({ code: "moderator_required" });
  });
});
