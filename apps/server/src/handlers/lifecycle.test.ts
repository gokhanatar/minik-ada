import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { DELETION, MS, RETENTION } from "../config";
import { COLLECTION_POLICY } from "../pure/deletion";
import { buildQueueDoc } from "../shared/moderation-queue";
import { caller, DEVICE_1, fullSaveBytes, makeEnv, makeFriends, PLAYER_A, PLAYER_B, seedPlayer, type TestEnv } from "../testing/fixtures";
import type { AccountDoc, DeletionRequestDoc, PlayerDoc, ProfileCard } from "../types";
import { paths, storagePaths } from "./common";
import { deletionCancel, deletionExpedite, exportData, onDeletionRequested, processDeletions, purgePlayer, runCleanup } from "./lifecycle";
import { onSaveUploaded } from "./sync";

const UID = "uid-parent";

async function world(): Promise<TestEnv> {
  const t = makeEnv();
  await seedPlayer(t, { uid: UID, pid: PLAYER_A, features: ["cloudSave", "friendsVisit", "receiveStickers"], visibility: "friends" });
  await seedPlayer(t, { uid: "uid-b", pid: PLAYER_B, features: ["friendsVisit"] });
  await makeFriends(t, PLAYER_A, PLAYER_B);
  await t.blobs.put(storagePaths.incoming(PLAYER_A, DEVICE_1, 1), fullSaveBytes({ playerId: PLAYER_A, deviceId: DEVICE_1, seq: 1, createdAt: t.clock.nowMs() - 5 * MS.day }, t.clock.nowMs()), "application/x-minik-island");
  await onSaveUploaded(t.env, storagePaths.incoming(PLAYER_A, DEVICE_1, 1));
  await t.db.set("reactions/r1", { fromPlayerId: PLAYER_B, toPlayerId: PLAYER_A, stickerId: "s", cell: 1, state: "new", createdAt: 1 });
  await t.db.set("visits/v1", { visitorId: PLAYER_A, hostId: PLAYER_B, snapshotVer: 1, at: 1 });
  await t.db.set("purchases/p1", { txId: "p1", playerId: PLAYER_A, productId: "iap.inci.small_01", store: "play", deliveredAt: 1, kind: "pearls" });
  await t.db.set(`entitlements/${PLAYER_A}`, { products: {}, giftGranted: {} });
  await t.db.set("reports/rep1", { reporterPid: PLAYER_A, targetType: "profile", targetId: PLAYER_B, category: "other", createdAt: 1, createdAtMs: t.clock.nowMs() });
  await t.db.set("moderationQueue/q1", buildQueueDoc({ targetType: "profile", targetId: PLAYER_A, ownerId: PLAYER_A, reason: "reports", ownerAgeBand: "under_13", audience: "friends", nowMs: 1 }));
  return t;
}

const request = async (t: TestEnv, id: string, o: Partial<DeletionRequestDoc> = {}): Promise<void> => {
  await t.db.set(`deletionRequests/${id}`, { uid: UID, scope: "profile", playerId: PLAYER_A, immediate: false, state: "requested", createdAt: t.clock.nowMs(), ...o } satisfies DeletionRequestDoc);
};

describe("silme istegi: hemen gizle, 30 gun geri alma, sonra kalici", () => {
  it("istek: profil baskalarina ANINDA gorunmez olur, pencere 30 gun", async () => {
    const t = await world();
    await request(t, "d1");
    const r = await onDeletionRequested(t.env, "d1");
    expect(r).toEqual({ ok: true, value: { executeAfter: t.clock.nowMs() + DELETION.graceMs } });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ deleted: true, visibility: "private" });
    expect(await t.db.get<ProfileCard & { hidden?: boolean }>(`profiles/${PLAYER_A}`)).toMatchObject({ hidden: true });
    expect(await t.db.get(`islands/${PLAYER_A}`)).toMatchObject({ status: "hidden", visibility: "private" });
    expect((await t.db.get<AccountDoc>(`accounts/${UID}`))?.deletion).toEqual({ state: "requested", requestId: "d1" });
    // The files stay during the window.
    expect(await t.blobs.get(storagePaths.current(PLAYER_A))).toBeDefined();
  });
  it("baskasinin profili / hesabi icin istek reddedilir ve silinir", async () => {
    const t = await world();
    await request(t, "d2", { uid: "uid-b", playerId: PLAYER_A });
    expect(await onDeletionRequested(t.env, "d2")).toMatchObject({ ok: false, code: "not_owner" });
    expect(await t.db.get("deletionRequests/d2")).toBeUndefined();
    expect((await t.db.get<PlayerDoc>(`players/${PLAYER_A}`))?.deleted).toBeUndefined();
  });
  it("pencere icinde iptal: profil geri gorunur; pencere sonrasi iptal olmaz", async () => {
    const t = await world();
    await request(t, "d1");
    await onDeletionRequested(t.env, "d1");
    t.clock.advance(5 * MS.day);
    expect(await deletionCancel(t.env, caller("baska", null), "d1")).toMatchObject({ code: "invalid" });
    expect(await deletionCancel(t.env, caller(UID, null), "d1")).toEqual({ ok: true, value: undefined });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ deleted: false });
    expect(await t.db.get<ProfileCard & { hidden?: boolean }>(`profiles/${PLAYER_A}`)).toMatchObject({ hidden: false });
    expect((await t.db.get<AccountDoc>(`accounts/${UID}`))?.deletion.state).toBe("none");
    expect(await processDeletions(t.env)).toBe(0);
    await request(t, "d3");
    await onDeletionRequested(t.env, "d3");
    t.clock.advance(DELETION.graceMs + 1);
    expect(await deletionCancel(t.env, caller(UID, null), "d3")).toMatchObject({ code: "window_closed" });
  });
  it("pencere dolunca profil kalici silinir: tum koleksiyonlar, Storage, onay; arkadas ve satin alma kayitlari kurala gore", async () => {
    const t = await world();
    await request(t, "d1");
    await onDeletionRequested(t.env, "d1");
    expect(await processDeletions(t.env)).toBe(0); // too early yet
    t.clock.advance(DELETION.graceMs + 1);
    expect(await processDeletions(t.env)).toBe(1);
    for (const p of [`players/${PLAYER_A}`, `profiles/${PLAYER_A}`, `entitlements/${PLAYER_A}`, `pearlLedger/${PLAYER_A}`, `accounts/${UID}/consents/${PLAYER_A}`, "reactions/r1", "visits/v1"]) expect(await t.db.get(p), p).toBeUndefined();
    expect(await t.db.query(`players/${PLAYER_A}/devices`)).toHaveLength(0);
    expect(await t.blobs.list(`saves/${PLAYER_A}/`)).toHaveLength(0);
    expect(await t.blobs.list(`snapshots/${PLAYER_A}/`)).toHaveLength(0);
    // Legal retention: the entry stays but the identity field is cleared.
    expect(await t.db.get("purchases/p1")).toMatchObject({ playerId: "" });
    expect(await t.db.get("moderationQueue/q1")).toMatchObject({ ownerId: "" });
    expect(await t.db.get("reports/rep1")).toBeDefined();
    expect((await t.db.get<AccountDoc>(`accounts/${UID}`))).toMatchObject({ profiles: [], deletion: { state: "none" } });
    expect(await t.db.get<DeletionRequestDoc>("deletionRequests/d1")).toMatchObject({ state: "done" });
    // The other profile is not affected.
    expect(await t.db.get(`players/${PLAYER_B}`)).toBeDefined();
    // Running again is harmless.
    expect(await processDeletions(t.env)).toBe(0);
  });
  it("hesap silme: tum profiller + hesap agaci + Auth kaydi", async () => {
    const t = await world();
    await t.db.update(`accounts/${UID}`, { profiles: [PLAYER_A] });
    await t.blobs.put(storagePaths.exportZip(UID, "e1"), new Uint8Array([1]), "application/zip");
    await request(t, "d9", { scope: "account", playerId: null });
    await onDeletionRequested(t.env, "d9");
    t.clock.advance(DELETION.graceMs + 1);
    await processDeletions(t.env);
    expect(await t.db.get(`accounts/${UID}`)).toBeUndefined();
    expect(await t.db.get(`players/${PLAYER_A}`)).toBeUndefined();
    expect(await t.blobs.list(`exports/${UID}/`)).toHaveLength(0);
    expect(t.deletedUsers).toEqual([UID]);
  });
  it("e-posta onayiyla hizlandirma: en gec 72 saat; pencereyi uzatmaz", async () => {
    const t = await world();
    await request(t, "d1");
    await onDeletionRequested(t.env, "d1");
    expect(await deletionExpedite(t.env, { requestId: "d1", uid: "baska" })).toMatchObject({ code: "invalid" });
    const r = await deletionExpedite(t.env, { requestId: "d1", uid: UID });
    expect(r).toEqual({ ok: true, value: { executeAfter: t.clock.nowMs() + DELETION.immediateMs } });
    t.clock.advance(DELETION.immediateMs + 1);
    expect(await processDeletions(t.env)).toBe(1);
    expect(await t.db.get(`players/${PLAYER_A}`)).toBeUndefined();
  });
  it("hiz siniri: gunde 5 silme istegi", async () => {
    const t = await world();
    let last: unknown;
    for (let i = 0; i < 6; i++) {
      await request(t, `d${i}`);
      last = await onDeletionRequested(t.env, `d${i}`);
    }
    expect(last).toMatchObject({ ok: false, code: "rate_limited" });
  });
});

describe("silme bildirimi tamamligi", () => {
  it("purgePlayer her player-tree/doc-by-player/by-field koleksiyonunu ele alir (bildirimden turetilir)", async () => {
    const t = await world();
    const before = t.db.docs.size;
    const r = await purgePlayer(t.env, PLAYER_A, UID);
    expect(r.docs).toBeGreaterThan(5);
    expect(t.db.docs.size).toBeLessThan(before);
    const leftovers = [...t.db.docs.keys()].filter((k) => k.includes(PLAYER_A) && !k.startsWith("reports/") && !k.startsWith("purchases/") && !k.startsWith("moderationQueue/") && !k.startsWith("accounts/") && !k.startsWith("rateLimits/"));
    expect(leftovers).toEqual([]);
    expect(Object.keys(COLLECTION_POLICY).length).toBeGreaterThan(15);
  });
});

describe("exportData", () => {
  it("zip: README, data.json, save/current.minik; baskasinin verisi yok; idempotent", async () => {
    const t = await world();
    const r = await exportData(t.env, caller(UID, PLAYER_A), { requestId: "exp00001" });
    if (!r.ok) throw new Error(r.code);
    expect(r.value.path).toBe(storagePaths.exportZip(UID, "exp00001"));
    const files = unzipSync((await t.blobs.get(r.value.path))!);
    expect(Object.keys(files).sort()).toEqual(["README.txt", "data.json", "save/current.minik"]);
    const json = JSON.parse(new TextDecoder().decode(files["data.json"]!));
    expect(json.counts.friends).toBe(1);
    expect(JSON.stringify(json)).not.toContain(PLAYER_B);
    expect(await exportData(t.env, caller(UID, PLAYER_A), { requestId: "exp00001" })).toEqual(r);
  });
  it("gunde 2 disa aktarma; App Check ve sahiplik gerekir", async () => {
    const t = await world();
    await exportData(t.env, caller(UID, PLAYER_A), { requestId: "exp00001" });
    await exportData(t.env, caller(UID, PLAYER_A), { requestId: "exp00002" });
    expect(await exportData(t.env, caller(UID, PLAYER_A), { requestId: "exp00003" })).toMatchObject({ code: "rate_limited" });
    expect(await exportData(t.env, caller(UID, PLAYER_A, { appCheck: false }), { requestId: "exp00004" })).toMatchObject({ code: "app_check_required" });
    expect(await exportData(t.env, caller("baska", PLAYER_A), { requestId: "exp00005" })).toMatchObject({ code: "not_owner" });
  });
});

describe("zamanlanmis temizlik", () => {
  it("suresi dolan belgeleri ve dosyalari saklama surelerine gore siler; taze olana dokunmaz", async () => {
    const t = makeEnv();
    const now = t.clock.nowMs();
    // Files of a player who has an owner are not orphans (the orphan scan is in a separate test).
    await t.db.set("players/p", { ownerUid: "u", ageBand: "under_13", createdAt: 1, trust: "plausible", flags: {}, visibility: "private" });
    await t.db.set("visits/old", { createdAtMs: now - RETENTION.visitsMs - 1 });
    await t.db.set("reactions/old", { createdAtMs: now - RETENTION.reactionsMs - 1 });
    await t.db.set("idempotency/old", { at: now - RETENTION.idempotencyMs - 1 });
    await t.db.set("rateLimits/old", { windowStart: now - 2 * MS.day, count: 1 });
    await t.db.set("pairings/old", { expiresAt: now - RETENTION.pairingMs - 1 });
    await t.db.set("parentCodes/old", { expiresAt: now - RETENTION.pairingMs - 1 });
    await t.db.set("reports/old", { createdAtMs: now - RETENTION.reportsMs - 1 });
    await t.db.set("friendRequests/gone", { state: "expired", expiresAt: now - RETENTION.pendingMs - 1 });
    await t.db.set("players/p/devices/d-old", { lastSyncAt: now - RETENTION.deviceIdleMs - 1 });
    await t.blobs.put("saves/p/incoming/x.minik", new Uint8Array([1]), "x");
    await t.blobs.put("saves/p/conflict/y.minik", new Uint8Array([1]), "x");
    await t.blobs.put("saves/p/current.minik", new Uint8Array([1]), "x");
    await t.blobs.put("exports/u/z.zip", new Uint8Array([1]), "x");
    t.clock.advance(RETENTION.conflictMs + 1);
    // Fresh records are added afterwards.
    const later = t.clock.nowMs();
    await t.blobs.put("saves/p/incoming/fresh.minik", new Uint8Array([1]), "x");
    await t.db.set("idempotency/new", { at: later });
    await t.db.set("players/p/devices/d-new", { lastSyncAt: later });
    await t.db.set("visits/new", { createdAtMs: later });
    await t.db.set("friendRequests/exp", { state: "pending_parent", expiresAt: later - 1 });
    const rep = await runCleanup(t.env);
    for (const k of ["visits/old", "reactions/old", "idempotency/old", "rateLimits/old", "pairings/old", "parentCodes/old", "reports/old", "friendRequests/gone", "players/p/devices/d-old"]) expect(await t.db.get(k), k).toBeUndefined();
    for (const k of ["idempotency/new", "players/p/devices/d-new", "visits/new"]) expect(await t.db.get(k), k).toBeDefined();
    expect(await t.db.get("friendRequests/exp")).toMatchObject({ state: "expired" });
    const left = (await t.blobs.list("")).map((f) => f.path).sort();
    expect(left).toEqual(["saves/p/current.minik", "saves/p/incoming/fresh.minik"]);
    expect(rep.blobs["conflict"]).toBe(1);
    expect(rep.docs["visits"]).toBeGreaterThanOrEqual(1);
  });
});

describe("saklama kapsamı (U-03): zamanlanmış temizlik tablosu", () => {
  it("karar kayıtları 1 yıl: yalnız karara bağlanmış kuyruk, karar, kapanmış itiraz, denetim günlüğü silinir; açık kalemler ve taze kayıtlar kalır", async () => {
    const t = makeEnv();
    const now = t.clock.nowMs();
    const old = now - RETENTION.moderationRecordsMs - 1;
    const q = (extra: object) => ({ ...buildQueueDoc({ targetType: "plan", targetId: "x", ownerId: PLAYER_A, reason: "name_pending", ownerAgeBand: "under_13", audience: "friends", nowMs: old }), ...extra });
    await t.db.set("moderationQueue/decidedOld", q({ state: "decided", status: "approved" }));
    await t.db.set("moderationQueue/openOld", q({ state: "open" }));
    await t.db.set("moderationQueue/decidedNew", { ...q({ state: "decided" }), enqueuedAt: now });
    await t.db.set("moderationDecisions/dOld", { queueId: "x", at: old });
    await t.db.set("moderationDecisions/dNew", { queueId: "x", at: now });
    await t.db.set("appeals/aClosed", { createdAt: old, status: "upheld" });
    await t.db.set("appeals/aOpen", { createdAt: old, status: "open" });
    await t.db.set("auditLog/old", { at: old });
    await t.db.set("auditLog/new", { at: now });
    const rep = await runCleanup(t.env);
    for (const k of ["moderationQueue/decidedOld", "moderationDecisions/dOld", "appeals/aClosed", "auditLog/old"]) expect(await t.db.get(k), k).toBeUndefined();
    for (const k of ["moderationQueue/openOld", "moderationQueue/decidedNew", "moderationDecisions/dNew", "appeals/aOpen", "auditLog/new"]) expect(await t.db.get(k), k).toBeDefined();
    expect(rep.docs["moderationQueue"]).toBe(1);
    expect(rep.docs["appeals"]).toBe(1);
  });

  it("çıkartma silinince gelen kutusu satırı da gider; ziyaret 30 gün; çıkartma 180 gün sınırında", async () => {
    const t = makeEnv();
    const now = t.clock.nowMs();
    await t.db.set("reactions/r1", { fromPlayerId: PLAYER_B, toPlayerId: PLAYER_A, createdAtMs: now - RETENTION.reactionsMs - 1 });
    await t.db.set(`players/${PLAYER_A}/inbox/r1`, { reactionId: "r1", at: now });
    await t.db.set("reactions/r2", { fromPlayerId: PLAYER_B, toPlayerId: PLAYER_A, createdAtMs: now - RETENTION.reactionsMs + MS.day });
    await t.db.set(`players/${PLAYER_A}/inbox/r2`, { reactionId: "r2", at: now });
    await runCleanup(t.env);
    expect(await t.db.get("reactions/r1")).toBeUndefined();
    expect(await t.db.get(`players/${PLAYER_A}/inbox/r1`)).toBeUndefined();
    expect(await t.db.get("reactions/r2")).toBeDefined();
    expect(await t.db.get(`players/${PLAYER_A}/inbox/r2`)).toBeDefined();
  });

  it("vitrin: süresi (hafta sonu + 52 hafta) dolan öğe belge + tepkiler + fotoğrafla gider; taze öğe kalır", async () => {
    const t = makeEnv();
    const now = t.clock.nowMs();
    await t.db.set("showcaseEntries/old", { ownerId: PLAYER_A, week: 1, kind: "photo", status: "approved", audience: "friends", publishedAt: 1, ownerBand: "under_13", expireAt: now - 1 });
    await t.db.set("showcaseEntries/old/stickers/p2", { fromPlayerId: PLAYER_B, sticker: 1, at: 1 });
    await t.blobs.put(storagePaths.showcasePhoto("old"), new Uint8Array([1]), "image/jpeg");
    await t.db.set("showcaseEntries/new", { ownerId: PLAYER_A, week: 9, kind: "photo", status: "approved", audience: "friends", publishedAt: 1, ownerBand: "under_13", expireAt: now + MS.day });
    await t.db.set("players/" + PLAYER_A, { ownerUid: "u", ageBand: "under_13", createdAt: 1, trust: "plausible", flags: {}, visibility: "private" });
    await t.blobs.put(storagePaths.showcasePhoto("new"), new Uint8Array([1]), "image/jpeg");
    await t.db.set("showcaseEntries/new/stickers/p2", { fromPlayerId: PLAYER_B, sticker: 1, at: 1 });
    await runCleanup(t.env);
    expect(await t.db.get("showcaseEntries/old")).toBeUndefined();
    expect(await t.db.get("showcaseEntries/old/stickers/p2")).toBeUndefined();
    expect(await t.blobs.get(storagePaths.showcasePhoto("old"))).toBeUndefined();
    expect(await t.db.get("showcaseEntries/new")).toBeDefined();
    expect(await t.db.get("showcaseEntries/new/stickers/p2")).toBeDefined();
    expect(await t.blobs.get(storagePaths.showcasePhoto("new"))).toBeDefined();
  });

  it("yükleme kutuları (plan, vitrin fotoğrafı) 1 gün; yetim dosyalar (sahibi/belgesi yok) 1 günden sonra silinir, sahipli dosya kalır", async () => {
    const t = makeEnv();
    await t.db.set("players/alive", { ownerUid: "u", ageBand: "under_13", createdAt: 1, trust: "plausible", flags: {}, visibility: "private" });
    await t.db.set(paths.plan("planKEPT1"), { ownerId: "alive" });
    await t.db.set(paths.showcase("entKEPT1"), { ownerId: "alive" });
    for (const p of ["plans-incoming/alive/a.minikplan", "showcase-incoming/alive/a.jpg", "saves/gone/current.minik", "snapshots/gone/1.minik", "plans/planGONE1/plan.minikplan", "showcase/entGONE1/photo.jpg", "saves/alive/current.minik", "plans/planKEPT1/plan.minikplan", "showcase/entKEPT1/photo.jpg"]) await t.blobs.put(p, new Uint8Array([1]), "x");
    t.clock.advance(RETENTION.incomingMs + 1);
    const rep = await runCleanup(t.env);
    expect((await t.blobs.list("")).map((f) => f.path).sort()).toEqual(["plans/planKEPT1/plan.minikplan", "saves/alive/current.minik", "showcase/entKEPT1/photo.jpg"]);
    expect(rep.blobs).toMatchObject({ planIncoming: 1, showcaseIncoming: 1, orphanSaves: 1, orphanSnapshots: 1, orphanPlans: 1, orphanShowcase: 1 });
  });

  it("zaman ilerletmeli: silme isteği -> 30 gün geri alma -> kalıcı silme (plan + vitrin dosyaları, başkasının öğesine bıraktığı çıkartma dahil); 60 günü aşan bekleyen silme görünür", async () => {
    const t = await world();
    await t.db.set(paths.plan("planAAAA1"), { ownerId: PLAYER_A, status: "approved" });
    await t.blobs.put(storagePaths.plan("planAAAA1"), new Uint8Array([1]), "x");
    await t.db.set(paths.showcase("entAAAA1"), { ownerId: PLAYER_A, week: 1, kind: "photo", status: "approved", audience: "friends", publishedAt: 1, ownerBand: "under_13" });
    await t.db.set("showcaseEntries/entAAAA1/stickers/" + PLAYER_B, { fromPlayerId: PLAYER_B, sticker: 1, at: 1 });
    await t.blobs.put(storagePaths.showcasePhoto("entAAAA1"), new Uint8Array([1]), "image/jpeg");
    await t.db.set(paths.showcase("entBBBB1"), { ownerId: PLAYER_B, week: 1, kind: "photo", status: "approved", audience: "friends", publishedAt: 1, ownerBand: "under_13" });
    await t.db.set("showcaseEntries/entBBBB1/stickers/" + PLAYER_A, { fromPlayerId: PLAYER_A, sticker: 2, at: 1 });
    await t.db.set("showcaseEntries/entBBBB1/stickers/" + PLAYER_B, { fromPlayerId: PLAYER_B, sticker: 3, at: 1 });
    await request(t, "dz1");
    await onDeletionRequested(t.env, "dz1");
    t.clock.advance(DELETION.graceMs - MS.day);
    expect(await processDeletions(t.env)).toBe(0);
    expect(await t.blobs.get(storagePaths.plan("planAAAA1"))).toBeDefined();
    t.clock.advance(2 * MS.day);
    expect(await processDeletions(t.env)).toBe(1);
    expect(await t.db.get(paths.plan("planAAAA1"))).toBeUndefined();
    expect(await t.blobs.get(storagePaths.plan("planAAAA1"))).toBeUndefined();
    expect(await t.blobs.get(storagePaths.showcasePhoto("entAAAA1"))).toBeUndefined();
    expect(await t.db.get(paths.showcase("entAAAA1"))).toBeUndefined();
    expect(await t.db.get(`showcaseEntries/entAAAA1/stickers/${PLAYER_B}`)).toBeUndefined();
    // Their own sticker on someone else's item is gone; someone else's remains.
    expect(await t.db.get(`showcaseEntries/entBBBB1/stickers/${PLAYER_A}`)).toBeUndefined();
    expect(await t.db.get(`showcaseEntries/entBBBB1/stickers/${PLAYER_B}`)).toBeDefined();
    expect(await t.blobs.get(storagePaths.current(PLAYER_A))).toBeUndefined();
    // A stuck deletion: shows up in the report once it exceeds 60 days (alarm).
    await request(t, "dz2", { uid: "uid-b", playerId: PLAYER_B });
    await t.db.set("deletionRequests/dz2", { uid: "uid-b", scope: "profile", playerId: PLAYER_B, immediate: false, state: "requested", createdAt: 1, executeAfter: t.clock.nowMs() + MS.day });
    t.clock.advance(DELETION.backupPurgeMs);
    const rep = await runCleanup(t.env);
    expect(rep.docs["stuckDeletions"]).toBe(1);
  });
});
