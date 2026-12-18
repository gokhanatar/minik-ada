import { sha256, toHex } from "@minik/core";
import { describe, expect, it } from "vitest";
import { SyncBeginResponse } from "@minik/schema";
import { LIMITS, MS } from "../config";
import { beginReq, caller, DEVICE_1, DEVICE_2, fullSaveBytes, makeEnv, PLAYER_A, seedPlayer, type TestEnv } from "../testing/fixtures";
import type { DeviceDoc, IslandMetaDoc, PearlBalanceDoc, PlayerDoc, SaveMetaDoc } from "../types";
import { storagePaths } from "./common";
import { compareVectors, effectiveVisibility, onSaveUploaded, syncBegin } from "./sync";

const UID = "uid-parent";

async function setup(features: Array<"cloudSave" | "friendsVisit"> = ["cloudSave"]): Promise<TestEnv> {
  const t = makeEnv();
  await seedPlayer(t, { uid: UID, pid: PLAYER_A, features });
  return t;
}

type UploadOpts = { deviceId: string; seq: number; vv?: Record<string, number>; playerId?: string; metaDeviceId?: string };
function saveBytes(t: TestEnv, o: UploadOpts): Uint8Array {
  return fullSaveBytes({ playerId: o.playerId ?? PLAYER_A, deviceId: o.metaDeviceId ?? o.deviceId, seq: o.seq, ...(o.vv ? { vv: o.vv } : {}), createdAt: t.clock.nowMs() - 20 * MS.day }, t.clock.nowMs());
}
async function upload(t: TestEnv, o: UploadOpts): Promise<string> {
  const path = storagePaths.incoming(PLAYER_A, o.deviceId, o.seq);
  await t.blobs.put(path, saveBytes(t, o), "application/x-minik-island");
  return path;
}

describe("surum vektoru", () => {
  it("equal / ahead / behind / concurrent", () => {
    expect(compareVectors({ a: 1 }, { a: 1 })).toBe("equal");
    expect(compareVectors({ a: 2 }, { a: 1 })).toBe("ahead");
    expect(compareVectors({ a: 1 }, { a: 2 })).toBe("behind");
    expect(compareVectors({ a: 2 }, { b: 1 })).toBe("concurrent");
    expect(compareVectors({}, { a: 0 })).toBe("equal");
  });
});

describe("syncBegin", () => {
  it("onay yoksa reddeder; App Check ve aktif profil gerekir", async () => {
    const t = await setup([]);
    const r = await syncBegin(t.env, caller(UID, PLAYER_A), beginReq({ requestId: "r0000001", deviceId: DEVICE_1, platform: "ios", seq: 1, vv: { [DEVICE_1]: 1 } }));
    expect(r).toMatchObject({ ok: false, code: "consent_required" });
    expect(await syncBegin(t.env, caller(UID, PLAYER_A, { appCheck: false }), beginReq({ requestId: "r0000002", deviceId: DEVICE_1, platform: "ios", seq: 1, vv: {} }))).toMatchObject({ ok: false, code: "app_check_required" });
    expect(await syncBegin(t.env, caller(UID, null), beginReq({ requestId: "r0000003", deviceId: DEVICE_1, platform: "ios", seq: 1, vv: {} }))).toMatchObject({ ok: false, code: "no_active_profile" });
  });
  it("baskasinin profili icin bilet verilmez", async () => {
    const t = await setup();
    const r = await syncBegin(t.env, caller("uid-other", PLAYER_A), beginReq({ requestId: "r0000004", deviceId: DEVICE_1, platform: "ios", seq: 1, vv: {} }));
    expect(r).toMatchObject({ ok: false, code: "not_owner" });
  });
  it("ilk yukleme -> bilet; sunucuda kayit varken esit -> equal; geride -> behind; ileride -> ahead; eszamanli -> concurrent (+bilet)", async () => {
    const t = await setup();
    const first = await syncBegin(t.env, caller(UID, PLAYER_A), beginReq({ requestId: "r0000005", deviceId: DEVICE_1, platform: "ios", seq: 1, vv: { [DEVICE_1]: 1 }, checksum: toHex(sha256(saveBytes(t, { deviceId: DEVICE_1, seq: 1 }))) }));
    expect(first).toMatchObject({ ok: true, value: { decision: "first", ticket: { uploadPath: storagePaths.incoming(PLAYER_A, DEVICE_1, 1), checksum: toHex(sha256(saveBytes(t, { deviceId: DEVICE_1, seq: 1 }))), maxBytes: LIMITS.saveMaxBytes }, downloadPath: null, server: null } });
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }));
    let n = 0;
    // Every response must satisfy the wire contract (a schema shared with the client and the fake server).
    const d = async (vv: Record<string, number>, seq = 1, extra: { appContentVersion?: string } = {}) => {
      const r = await syncBegin(t.env, caller(UID, PLAYER_A), beginReq({ requestId: `r000b${++n}xx`, deviceId: DEVICE_2, platform: "android", seq, vv, ...extra }));
      if (!r.ok) throw new Error(r.code);
      return SyncBeginResponse.parse(r.value);
    };
    expect((await d({ [DEVICE_1]: 1 })).decision).toBe("equal");
    expect(await d({ [DEVICE_1]: 0 })).toMatchObject({ decision: "behind", ticket: null, downloadPath: storagePaths.current(PLAYER_A), server: { seq: 1, deviceId: DEVICE_1, vv: { [DEVICE_1]: 1 } } });
    expect(await d({ [DEVICE_1]: 2 })).toMatchObject({ decision: "ahead", ticket: { uploadPath: storagePaths.incoming(PLAYER_A, DEVICE_2, 1) } });
    expect((await d({ [DEVICE_2]: 1, [DEVICE_1]: 1 })).decision).toBe("ahead");
    expect(await d({ [DEVICE_2]: 1 })).toMatchObject({ decision: "concurrent", ticket: { uploadPath: storagePaths.incoming(PLAYER_A, DEVICE_2, 1) }, downloadPath: storagePaths.current(PLAYER_A) });
  });
  it("sunucudaki kayit daha yeni icerik surumundeyse deferred (bilet yok)", async () => {
    const t = await setup();
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }));
    const r = await syncBegin(t.env, caller(UID, PLAYER_A), beginReq({ requestId: "r0000def", deviceId: DEVICE_2, seq: 1, vv: { [DEVICE_2]: 1 }, appContentVersion: "0.9.0" }));
    expect(r).toMatchObject({ ok: true, value: { decision: "deferred", ticket: null, downloadPath: null } });
  });
  it("bozuk yuk ve baska oyuncunun ust verisi reddedilir; beklenen checksum'a uymayan yukleme reddedilir", async () => {
    const t = await setup();
    expect(await syncBegin(t.env, caller(UID, PLAYER_A), { requestId: "r0000bad", deviceId: DEVICE_1, platform: "ios", seq: 1, vv: {} })).toMatchObject({ ok: false, code: "bad_request" });
    expect(await syncBegin(t.env, caller(UID, PLAYER_A), beginReq({ requestId: "r0000oth", deviceId: DEVICE_1, seq: 1, vv: {}, playerId: "99999999-9999-4999-8999-999999999999" }))).toMatchObject({ ok: false, code: "not_owner" });
    await syncBegin(t.env, caller(UID, PLAYER_A), beginReq({ requestId: "r0000chk", deviceId: DEVICE_1, seq: 1, vv: { [DEVICE_1]: 1 }, checksum: "f".repeat(64) }));
    expect(await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }))).toMatchObject({ outcome: "rejected", reason: "checksum_mismatch" });
    expect(await t.db.get(`players/${PLAYER_A}/private/save`)).toBeUndefined();
  });
  it("hiz siniri: saatte 30 istek", async () => {
    const t = await setup();
    let last: unknown;
    for (let i = 0; i < 31; i++) last = await syncBegin(t.env, caller(UID, PLAYER_A), beginReq({ requestId: `rl${String(i).padStart(6, "0")}`, deviceId: DEVICE_1, platform: "ios", seq: 1, vv: {} }));
    expect(last).toMatchObject({ ok: false, code: "rate_limited" });
    t.clock.advance(MS.hour + 1);
    expect(await syncBegin(t.env, caller(UID, PLAYER_A), beginReq({ requestId: "after0001", deviceId: DEVICE_1, platform: "ios", seq: 1, vv: {} }))).toMatchObject({ ok: true });
  });
});

describe("onSaveUploaded", () => {
  it("ilk kayit terfi eder: current, meta, cihaz onayi, trust, cuzdan dogusu; yukleme kutusu bosalir", async () => {
    const t = await setup();
    const path = await upload(t, { deviceId: DEVICE_1, seq: 1 });
    const r = await onSaveUploaded(t.env, path);
    expect(r).toMatchObject({ outcome: "promoted", trust: "verified" });
    expect(await t.blobs.get(path)).toBeUndefined();
    expect(await t.blobs.get(storagePaths.current(PLAYER_A))).toBeDefined();
    expect(await t.db.get<SaveMetaDoc>(`players/${PLAYER_A}/private/save`)).toMatchObject({ seq: 1, vv: { [DEVICE_1]: 1 }, playerId: PLAYER_A, deviceId: DEVICE_1, contentVersion: "1.0.0" });
    expect(await t.db.get<DeviceDoc>(`players/${PLAYER_A}/devices/${DEVICE_1}`)).toMatchObject({ lastAckSeq: 1, syncState: "ok" });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ trust: "verified" });
    expect(await t.db.get<PearlBalanceDoc>(`pearlLedger/${PLAYER_A}`)).toMatchObject({ balance: 0 });
  });
  it("ayni dosya ikinci kez -> equal (idempotent); daha yeni -> terfi, eski history'ye gider", async () => {
    const t = await setup();
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }));
    expect(await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }))).toMatchObject({ outcome: "equal" });
    expect(await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 2 }))).toMatchObject({ outcome: "promoted" });
    const meta = await t.db.get<SaveMetaDoc>(`players/${PLAYER_A}/private/save`);
    expect(meta?.history.map((h) => h.seq)).toEqual([1]);
    expect(await t.blobs.get(storagePaths.history(PLAYER_A, 1))).toBeDefined();
  });
  it("gecmis en cok 3 tutulur", async () => {
    const t = await setup();
    for (let s = 1; s <= 6; s++) await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: s }));
    const hist = (await t.blobs.list(`saves/${PLAYER_A}/history/`)).map((f) => f.path);
    expect(hist).toHaveLength(LIMITS.historyKeep);
    const meta = await t.db.get<SaveMetaDoc>(`players/${PLAYER_A}/private/save`);
    expect(meta?.seq).toBe(6);
  });
  it("eszamanli dal conflict/ altina tasinir, cihaz 'conflict' olur, current degismez", async () => {
    const t = await setup();
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }));
    const r = await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_2, seq: 1 }));
    expect(r).toMatchObject({ outcome: "conflict" });
    expect(await t.blobs.get(storagePaths.conflict(PLAYER_A, DEVICE_2, 1))).toBeDefined();
    expect(await t.db.get<DeviceDoc>(`players/${PLAYER_A}/devices/${DEVICE_2}`)).toMatchObject({ syncState: "conflict" });
    expect((await t.db.get<SaveMetaDoc>(`players/${PLAYER_A}/private/save`))?.vv).toEqual({ [DEVICE_1]: 1 });
  });
  it("geride kalan dosya sunucuyu geri almaz", async () => {
    const t = await setup();
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 5 }));
    expect(await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 2 }))).toMatchObject({ outcome: "equal" });
    expect((await t.db.get<SaveMetaDoc>(`players/${PLAYER_A}/private/save`))?.seq).toBe(5);
  });
  it("kimlik uyusmazligi (baska oyuncunun dosyasini kendi yoluna yukleme) reddedilir", async () => {
    const t = await setup();
    const r = await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1, playerId: "99999999-9999-4999-8999-999999999999" }));
    expect(r).toMatchObject({ outcome: "rejected", reason: "identity_mismatch" });
    expect(await t.db.get(`players/${PLAYER_A}/private/save`)).toBeUndefined();
    const r2 = await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1, metaDeviceId: DEVICE_2 }));
    expect(r2).toMatchObject({ outcome: "rejected", reason: "identity_mismatch" });
  });
  it("onay yoksa, dosya bozuksa, yol gecersizse reddedilir ve kutu temizlenir", async () => {
    const noConsent = await setup([]);
    expect(await onSaveUploaded(noConsent.env, await upload(noConsent, { deviceId: DEVICE_1, seq: 1 }))).toMatchObject({ outcome: "rejected", reason: "consent_required" });
    const t = await setup();
    const path = storagePaths.incoming(PLAYER_A, DEVICE_1, 1);
    await t.blobs.put(path, new Uint8Array([1, 2, 3, 4]), "application/x-minik-island");
    expect(await onSaveUploaded(t.env, path)).toMatchObject({ outcome: "rejected" });
    expect(await t.blobs.get(path)).toBeUndefined();
    expect(await onSaveUploaded(t.env, "saves/x/incoming/y")).toMatchObject({ outcome: "rejected", reason: "bad_path" });
    expect(await onSaveUploaded(t.env, storagePaths.incoming(PLAYER_A, DEVICE_1, 9))).toMatchObject({ outcome: "rejected", reason: "missing" });
  });
  it("silinmis profilin yuklemesi reddedilir", async () => {
    const t = await setup();
    await t.db.update(`players/${PLAYER_A}`, { deleted: true });
    expect(await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }))).toMatchObject({ outcome: "rejected", reason: "no_player" });
  });
});

describe("anlik goruntu yayini", () => {
  it("gorunurluk private iken yayinlanmaz", async () => {
    const t = await setup(["cloudSave", "friendsVisit"]);
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }));
    expect(await t.db.get(`islands/${PLAYER_A}`)).toBeUndefined();
  });
  it("friends + onay: on denetimi gecen goruntu approved olur, profil karti guncellenir", async () => {
    const t = await setup(["cloudSave", "friendsVisit"]);
    await t.db.update(`players/${PLAYER_A}`, { visibility: "friends" });
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }));
    const isl = await t.db.get<IslandMetaDoc>(`islands/${PLAYER_A}`);
    expect(isl).toMatchObject({ status: "approved", snapshotVer: 1, visibility: "friends" });
    expect(await t.blobs.get(storagePaths.snapshot(PLAYER_A, 1))).toBeDefined();
    expect(await t.db.get(`profiles/${PLAYER_A}`)).toMatchObject({ snapshotVer: 1 });
  });
  it("10 dakikada en cok 1 yayin (hiz siniri); yayin ayri surumdur", async () => {
    const t = await setup(["cloudSave", "friendsVisit"]);
    await t.db.update(`players/${PLAYER_A}`, { visibility: "friends" });
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }));
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 2 }));
    expect((await t.db.get<IslandMetaDoc>(`islands/${PLAYER_A}`))?.snapshotVer).toBe(1);
    t.clock.advance(11 * MS.min);
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 3 }));
    expect((await t.db.get<IslandMetaDoc>(`islands/${PLAYER_A}`))?.snapshotVer).toBe(2);
    // The last approved + 1 previous are kept.
    t.clock.advance(11 * MS.min);
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 4 }));
    const kept = (await t.blobs.list(`snapshots/${PLAYER_A}/`)).map((f) => f.path);
    expect(kept.sort()).toEqual([storagePaths.snapshot(PLAYER_A, 2), storagePaths.snapshot(PLAYER_A, 3)]);
  });
  it("ziyaret onayi yoksa yayinlanmaz", async () => {
    const t = await setup(["cloudSave"]);
    await t.db.update(`players/${PLAYER_A}`, { visibility: "friends" });
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }));
    expect(await t.db.get(`islands/${PLAYER_A}`)).toBeUndefined();
  });
  it("cocuk profili 'public' isteyemez: etkin gorunurluk friends'e iner", () => {
    expect(effectiveVisibility({ ageBand: "under_13", visibility: "public", flags: { adultVerified: true } })).toBe("friends");
    expect(effectiveVisibility({ ageBand: "adult", visibility: "public", flags: { adultVerified: false } })).toBe("friends");
    expect(effectiveVisibility({ ageBand: "adult", visibility: "public", flags: { adultVerified: true } })).toBe("public");
  });
  it("yetiskin public: insan incelemesi bekler, eski surum gorunur kalir", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: UID, pid: PLAYER_A, ageBand: "adult", adultVerified: true, features: ["cloudSave", "friendsVisit"], visibility: "public" });
    await onSaveUploaded(t.env, await upload(t, { deviceId: DEVICE_1, seq: 1 }));
    const isl = await t.db.get<IslandMetaDoc>(`islands/${PLAYER_A}`);
    expect(isl).toMatchObject({ status: "pending", pendingVer: 1, snapshotVer: 0 });
    const queue = await t.db.query<{ reason: string }>("moderationQueue");
    expect(queue[0]?.data.reason).toBe("public_submit");
  });
});
