import { ConsentGetResponse } from "@minik/schema";
import { sha256, toHex } from "@minik/core";
import { describe, expect, it } from "vitest";
import { MS, STICKER_IDS } from "../config";
import { beginReq, caller, DEVICE_1, fullSaveBytes, makeEnv, makeFriends, PLAYER_A, PLAYER_B, rid, seedPlayer, type TestEnv } from "../testing/fixtures";
import type { DeviceDoc, PlayerDoc, SaveMetaDoc } from "../types";
import { storagePaths } from "./common";
import { accountDelete, analyticsIngest, backupList, backupRestore, consentGet, consentRequest, moderationCheck, report, stickerDismiss, stickerLeave, syncResolve, visibilitySet, visitRecord } from "./client-api";
import { onReactionCreated } from "./social";
import { onSaveUploaded, syncBegin } from "./sync";
import { BackupListResponse, BackupRestoreResponse, SyncResolveResponse } from "@minik/schema";

const A = (_t: TestEnv) => caller("u-a", PLAYER_A, { ageBand: "under_13" });
const B = (_t: TestEnv) => caller("u-b", PLAYER_B);

async function world(): Promise<TestEnv> {
  const t = makeEnv();
  await seedPlayer(t, { uid: "u-a", pid: PLAYER_A, features: ["cloudSave", "friendsVisit", "receiveStickers"] });
  await seedPlayer(t, { uid: "u-b", pid: PLAYER_B, features: ["cloudSave", "friendsVisit"] });
  await makeFriends(t, PLAYER_A, PLAYER_B);
  return t;
}
const saveBytes = (t: TestEnv, did: string, seq: number, vv?: Record<string, number>): Uint8Array => fullSaveBytes({ playerId: PLAYER_A, deviceId: did, seq, ...(vv ? { vv } : {}), createdAt: t.clock.nowMs() - 9 * MS.day }, t.clock.nowMs());
const up = async (t: TestEnv, did: string, seq: number, vv?: Record<string, number>): Promise<void> => {
  const path = storagePaths.incoming(PLAYER_A, did, seq);
  await t.blobs.put(path, saveBytes(t, did, seq, vv), "application/x-minik-island");
  await onSaveUploaded(t.env, path);
};
const DEV2 = "1b2c3d4e-5f60-4b7c-9d8e-0f1a2b3c4d5e";

describe("istemci sozlesmesi: cihaz belgesi ve cuzdan yansimasi", () => {
  it("syncBegin lastRequestId yazar; yukleme sonucu lastResult olur", async () => {
    const t = await world();
    await syncBegin(t.env, A(t), beginReq({ requestId: "req-sync-1", deviceId: DEVICE_1, platform: "ios", seq: 1, vv: { [DEVICE_1]: 1 }, checksum: toHex(sha256(saveBytes(t, DEVICE_1, 1))) }));
    expect(await t.db.get<DeviceDoc>(`players/${PLAYER_A}/devices/${DEVICE_1}`)).toMatchObject({ lastRequestId: "req-sync-1" });
    await up(t, DEVICE_1, 1);
    expect(await t.db.get<DeviceDoc>(`players/${PLAYER_A}/devices/${DEVICE_1}`)).toMatchObject({ lastRequestId: "req-sync-1", lastResult: "promoted", lastAckSeq: 1 });
    await up(t, DEVICE_1, 1);
    expect((await t.db.get<DeviceDoc>(`players/${PLAYER_A}/devices/${DEVICE_1}`))?.lastResult).toBe("equal");
    await up(t, DEV2, 1);
    expect((await t.db.get<DeviceDoc>(`players/${PLAYER_A}/devices/${DEV2}`))).toMatchObject({ lastResult: "conflict", syncState: "conflict" });
  });
  it("cuzdan yansimasi players/{p}/private/wallet dogus bakiyesini tasir", async () => {
    const t = await world();
    await up(t, DEVICE_1, 1);
    expect(await t.db.get(`players/${PLAYER_A}/private/wallet`)).toMatchObject({ pearls: 0, entitlements: [] });
  });
});

describe("cakisma cozumu ve yedekler", () => {
  it("syncResolve local: yerel dal current olur, eski current conflict/'a gider, vektorler birlesir; hicbir dal silinmez", async () => {
    const t = await world();
    await up(t, DEVICE_1, 1);
    await up(t, DEV2, 1);
    const r = await syncResolve(t.env, A(t), { requestId: "req-res-001", deviceId: DEV2, seq: 1, choice: "local" });
    expect(r).toEqual({ ok: true, value: { seq: 1 } });
    expect(SyncResolveResponse.parse((r as { value: unknown }).value)).toEqual({ seq: 1 });
    expect(await t.db.get<SaveMetaDoc>(`players/${PLAYER_A}/private/save`)).toMatchObject({ deviceId: DEV2, seq: 1, vv: { [DEVICE_1]: 1, [DEV2]: 1 } });
    expect((await t.db.get<DeviceDoc>(`players/${PLAYER_A}/devices/${DEV2}`))?.syncState).toBe("ok");
    expect(await t.blobs.get(storagePaths.conflict(PLAYER_A, DEV2, 1))).toBeUndefined();
    expect(await t.blobs.get(storagePaths.conflict(PLAYER_A, DEVICE_1, 1))).toBeDefined();
    expect(await syncResolve(t.env, A(t), { requestId: "req-res-002", deviceId: DEV2, seq: 1, choice: "local" })).toMatchObject({ code: "no_conflict" });
    // Same requestId a second time: first result.
    expect(await syncResolve(t.env, A(t), { requestId: "req-res-001", deviceId: DEV2, seq: 1, choice: "local" })).toEqual(r);

    const s = await world();
    await up(s, DEVICE_1, 1);
    await up(s, DEV2, 1);
    await syncResolve(s.env, A(s), { requestId: "req-res-003", deviceId: DEV2, seq: 1, choice: "server" });
    expect((await s.db.get<SaveMetaDoc>(`players/${PLAYER_A}/private/save`))?.vv).toEqual({ [DEVICE_1]: 1 });
    // The unchosen local branch is kept for 30 days (docs/40 s3.5 rule 2); not deleted.
    expect(await s.blobs.get(storagePaths.conflict(PLAYER_A, DEV2, 1))).toBeDefined();
    expect(await syncResolve(s.env, A(s), { requestId: "req-res-004", deviceId: DEV2, seq: 1, choice: "remote" })).toMatchObject({ code: "bad_request" });
  });
  it("backupList: history + conflict yedekleri ust veriyle; backupRestore yalniz yol verir ve dosyalari degistirmez", async () => {
    const t = await world();
    for (const s of [1, 2, 3]) await up(t, DEVICE_1, s);
    await up(t, DEV2, 1);
    const list = await backupList(t.env, A(t));
    if (!list.ok) throw new Error(list.code);
    const parsed = BackupListResponse.parse(list.value);
    expect(parsed.items.map((i) => i.id).sort()).toEqual([`conflict/${DEV2}-1`, "history/1", "history/2"]);
    expect(parsed.items.find((i) => i.id === "history/2")?.meta).toMatchObject({ seq: 2, deviceId: DEVICE_1, playerId: PLAYER_A });
    const cur3 = await t.blobs.get(storagePaths.current(PLAYER_A));
    const meta3 = await t.db.get<SaveMetaDoc>(`players/${PLAYER_A}/private/save`);
    const r = await backupRestore(t.env, A(t), { id: "history/2" });
    expect(r).toEqual({ ok: true, value: { path: storagePaths.history(PLAYER_A, 2) } });
    expect(BackupRestoreResponse.parse((r as { value: unknown }).value).path).toBe(storagePaths.history(PLAYER_A, 2));
    expect(await backupRestore(t.env, A(t), { id: `conflict/${DEV2}-1` })).toEqual({ ok: true, value: { path: storagePaths.conflict(PLAYER_A, DEV2, 1) } });
    expect(await t.blobs.get(storagePaths.current(PLAYER_A))).toEqual(cur3);
    expect(await t.db.get<SaveMetaDoc>(`players/${PLAYER_A}/private/save`)).toEqual(meta3);
    expect(await backupRestore(t.env, A(t), { id: "history/99" })).toMatchObject({ code: "not_found" });
    expect(await backupRestore(t.env, A(t), { id: "baska" })).toMatchObject({ code: "not_found" });
    expect(await backupRestore(t.env, A(t), {})).toMatchObject({ code: "bad_request" });
  });
});

describe("onay, silme, gorunurluk", () => {
  it("consentGet / consentRequest: bekleme durumu; granted ezilmez", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: "u-a", pid: PLAYER_A, features: [] });
    expect(await consentGet(t.env, A(t))).toMatchObject({ ok: true, value: { state: "none" } });
    // Under 13: a verifiable parental consent (VPC) session opens; `granted` arrives only via the webhook.
    const asked = await consentRequest(t.env, A(t), { playerId: PLAYER_A, features: { cloudSave: true } });
    expect(asked).toMatchObject({ ok: true, value: { state: "pending_verification", session: { id: expect.stringMatching(/^vpc_/) } } });
    // Wire format: all consent keys complete (missing = false); the request field (`requested`) is not exposed.
    const pending = await consentGet(t.env, A(t), { playerId: PLAYER_A });
    expect(pending).toMatchObject({ ok: true, value: { state: "pending_verification", features: { cloudSave: false, friendsVisit: false, receiveStickers: false, publishPlans: false } } });
    expect(ConsentGetResponse.safeParse(pending.ok ? pending.value : null).success).toBe(true);
    expect(await consentGet(t.env, A(t), { playerId: PLAYER_B })).toMatchObject({ ok: false, code: "not_owner" });
    expect(await consentRequest(t.env, A(t), { features: {} })).toMatchObject({ ok: false, code: "bad_request" });
    const g = await world();
    expect(await consentRequest(g.env, A(g), { playerId: PLAYER_A, features: {} })).toEqual({ ok: true, value: { state: "granted" } });
  });
  it("accountDelete gizler ve 30 gun penceresi kurar", async () => {
    const t = await world();
    const r = await accountDelete(t.env, caller("u-a", null), { requestId: "req-del-001" });
    expect(r).toMatchObject({ ok: true });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ deleted: true });
    expect(await accountDelete(t.env, caller("u-a", null, { appCheck: false }), { requestId: "req-del-002" })).toMatchObject({ code: "app_check_required" });
  });
  it("visibilitySet kurallarla ayni: cocuk public yok, onaysiz friends yok", async () => {
    const t = await world();
    expect(await visibilitySet(t.env, A(t), { visibility: "friends" })).toMatchObject({ ok: true });
    expect(await visibilitySet(t.env, A(t), { visibility: "public" })).toMatchObject({ code: "public_not_allowed" });
    expect(await visibilitySet(t.env, A(t), { visibility: "herkes" })).toMatchObject({ code: "bad_visibility" });
    const n = makeEnv();
    await seedPlayer(n, { uid: "u-a", pid: PLAYER_A, features: [] });
    expect(await visibilitySet(n.env, A(n), { visibility: "friends" })).toMatchObject({ code: "consent_required" });
    expect(await visibilitySet(n.env, A(n), { visibility: "private" })).toMatchObject({ ok: true });
  });
});

describe("ziyaret, cikartma, sikayet, suzgec, analitik", () => {
  it("visitRecord yalnizca aktif arkadas; stickerLeave kutuya yazar; stickerDismiss temizler", async () => {
    const t = await world();
    const vr = { requestId: rid(), hostId: PLAYER_A, snapshotVer: 1 };
    expect(await visitRecord(t.env, B(t), vr)).toEqual({ ok: true, value: {} });
    // Same requestId a second time: no second visit document is written.
    expect(await visitRecord(t.env, B(t), vr)).toEqual({ ok: true, value: {} });
    expect(await t.db.query("visits")).toHaveLength(1);
    await seedPlayer(t, { uid: "u-x", pid: "9f506ed1-4d71-4ebf-9a55-6c2dab8e5fb4", features: ["friendsVisit"] });
    expect(await visitRecord(t.env, caller("u-x", "9f506ed1-4d71-4ebf-9a55-6c2dab8e5fb4"), { requestId: rid(), hostId: PLAYER_A, snapshotVer: 1 })).toMatchObject({ code: "not_friend" });
    const sreq = { requestId: rid(), hostId: PLAYER_A, sticker: 0, cell: 4 };
    const s = await stickerLeave(t.env, B(t), sreq);
    // Retry: same sticker, no second document and no second quota spend.
    expect(await stickerLeave(t.env, B(t), sreq)).toEqual(s);
    if (!s.ok) throw new Error(s.code);
    expect(await t.db.get(`players/${PLAYER_A}/inbox/${s.value.id}`)).toMatchObject({ sticker: 0, fromPlayerId: PLAYER_B });
    expect((await t.db.get<{ stickerId: string }>(`reactions/${s.value.id}`))?.stickerId).toBe(STICKER_IDS[0]);
    expect(await stickerLeave(t.env, B(t), { requestId: rid(), hostId: PLAYER_A, sticker: 99, cell: 4 })).toMatchObject({ code: "bad_sticker" });
    // The trigger does not reprocess the callable's document: the daily quota is not spent twice (found in the emulator contract).
    expect(await onReactionCreated(t.env, s.value.id)).toBe("kept");
    for (let i = 0; i < 2; i++) expect(await stickerLeave(t.env, B(t), { requestId: rid(), hostId: PLAYER_A, sticker: 1, cell: i })).toMatchObject({ ok: true });
    expect(await onReactionCreated(t.env, s.value.id)).toBe("kept");
    expect(await stickerLeave(t.env, B(t), { requestId: rid(), hostId: PLAYER_A, sticker: 1, cell: 9 })).toMatchObject({ ok: false, code: "rejected" });
    expect(await stickerDismiss(t.env, B(t), { reactionId: s.value.id })).toMatchObject({ code: "not_found" });
    expect(await stickerDismiss(t.env, A(t), { reactionId: s.value.id })).toEqual({ ok: true, value: undefined });
    expect(await t.db.get(`players/${PLAYER_A}/inbox/${s.value.id}`)).toBeUndefined();
  });
  it("report ve moderationCheck", async () => {
    const t = await world();
    const rq = { requestId: rid(), targetType: "profile", targetId: PLAYER_B, category: "other" } as const;
    const first = await report(t.env, A(t), rq);
    expect(first).toMatchObject({ ok: true });
    expect(await report(t.env, A(t), rq)).toEqual(first);
    expect(await t.db.query("reports")).toHaveLength(1);
    expect(await report(t.env, A(t), { requestId: rid(), targetType: "profile", targetId: PLAYER_B, category: "serbest" as never })).toMatchObject({ code: "bad_request" });
    // Single wire contract: `{kind, text, locale?}` -> `{status, category}` (client and server share the schema).
    expect(moderationCheck(t.env, A(t), { kind: "name", text: "Mavi Ada", locale: "tr" })).toEqual({ ok: true, value: { status: "approved", category: null } });
    expect(moderationCheck(t.env, A(t), { kind: "name", text: "a\u200bb" })).toMatchObject({ ok: true, value: { status: "rejected" } });
    expect(moderationCheck(t.env, A(t), { text: "Mavi Ada" })).toMatchObject({ code: "bad_request" });
    expect(moderationCheck(t.env, A(t), { kind: "name", text: "x", extra: 1 })).toMatchObject({ code: "bad_request" });
    expect(moderationCheck(t.env, caller("u", null, { appCheck: false }), { kind: "name", text: "x" })).toMatchObject({ code: "app_check_required" });
  });
  it("analyticsIngest serbest metni ve bilinmeyen alanlari eler", async () => {
    const t = await world();
    const r = await analyticsIngest(t.env, A(t), { events: [{ name: "level_up", props: { as: 3, ok: true, note: "Ali'nin adasi", tag: "ab_test" } }, { name: "BAD NAME" }, 5] });
    expect(r).toEqual({ ok: true, value: { accepted: 1 } });
    const f = await t.blobs.list("analytics/");
    const body = new TextDecoder().decode((await t.blobs.get(f[0]!.path))!);
    expect(body).toContain('"as":3');
    expect(body).not.toContain("Ali");
    expect(body).not.toContain(PLAYER_A);
    expect(await analyticsIngest(t.env, A(t), { events: new Array(201).fill({ name: "x" }) })).toMatchObject({ code: "bad_request" });
  });
});
