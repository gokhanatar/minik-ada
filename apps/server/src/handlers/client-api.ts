import { sha256, toHex } from "@minik/core";
import {
  BackupRestoreRequest,
  ConsentGetRequest,
  ConsentRequestRequest,
  FriendBlockRequest,
  ReportRequest,
  StickerDismissRequest,
  StickerLeaveRequest,
  SyncResolveRequest,
  VisitRecordRequest,
  type BackupListResponse,
  type BackupRestoreResponse,
  type ConsentGetResponse,
  type ConsentRequestResponse,
  type ReportResponse,
  type StickerLeaveResponse,
  type SyncResolveResponse,
} from "@minik/schema";
import { CONSENT_FEATURES, STICKER_IDS, VISIBILITIES, type ConsentFeature, type Visibility } from "../config";
import { fail, ok, type Caller, type Res } from "../ports";
import { checkNameServer } from "../pure/moderation";
import type { ConsentDoc, DeletionRequestDoc, DeviceDoc, PlayerDoc, ReactionDoc, ReportDoc, SaveMetaDoc, VisitDoc } from "../types";
import { hasConsent, idempotent, paths, rateLimit, requireProfile, storagePaths, type Env } from "./common";
import { onDeletionRequested } from "./lifecycle";
import { onReportCreated } from "./moderation";
import { friendRemove, onReactionCreated, onVisitCreated } from "./social";
import { mergeVv, metaOfStoredSave } from "./sync";

/**
 * Istemci sozlesmesindeki (packages/services-firebase `CallableName`) geri kalan cagrilabilir islemciler.
 * Adlar ve yollar istemciyle birebir; kurallar tarafindaki yazma yetkisi degismez (hepsi Admin SDK).
 */

export async function consentGet(env: Env, caller: Caller, raw?: unknown): Promise<Res<ConsentGetResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  // Istek aktif profili adlandirir; belirteçteki `pid` ile ayni olmali (baska profilin onayi okunamaz).
  if (raw !== undefined) {
    const parsed = ConsentGetRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    if (parsed.data.playerId !== me.value.id) return fail("not_owner");
  }
  const doc = await env.deps.db.get<ConsentDoc>(paths.consent(caller.uid, me.value.id));
  if (!doc) return ok(null);
  // Tel bicimi: eksik anahtarlar `false`; sunucuya ozgu alanlar (`requested`) cikmaz.
  const features = Object.fromEntries(CONSENT_FEATURES.map((f) => [f, doc.features[f] === true])) as Record<ConsentFeature, boolean>;
  return ok({ state: doc.state, features, policyVersion: doc.policyVersion, method: doc.method, at: doc.at });
}

/** Onay baslatma: dogrulanabilir ebeveyn onayi (VPC) bekleme durumu. `granted` yalniz webhook ile gelir. */
export async function consentRequest(env: Env, caller: Caller, raw: unknown): Promise<Res<ConsentRequestResponse>> {
  const { db, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ConsentRequestRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  if (parsed.data.playerId !== me.value.id) return fail("not_owner");
  const input = parsed.data;
  const cur = await db.get<ConsentDoc>(paths.consent(caller.uid, me.value.id));
  if (cur?.state === "granted") return ok({ state: "granted" });
  const doc: ConsentDoc & { requested: unknown } = { state: "pending_verification", features: {}, policyVersion: cur?.policyVersion ?? "0", method: String(input.method ?? "pending").slice(0, 32), at: clock.nowMs(), requested: input.features ?? {} };
  await db.set(paths.consent(caller.uid, me.value.id), doc);
  return ok({ state: "pending_verification" });
}

export async function accountDelete(env: Env, caller: Caller, input: { requestId: string }): Promise<Res<{ requestId: string; executeAfter: number }>> {
  const { db, clock } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(input.requestId)) return fail("bad_request_id");
  const req: DeletionRequestDoc = { uid: caller.uid, scope: "account", playerId: null, immediate: false, state: "requested", createdAt: clock.nowMs() };
  await db.set(`deletionRequests/${input.requestId}`, req);
  const r = await onDeletionRequested(env, input.requestId);
  return r.ok ? ok({ requestId: input.requestId, executeAfter: r.value.executeAfter }) : r;
}

/**
 * Cakisma cozumu (docs/40 s3.5): `server` -> uzak dal kalir, yuklenmis yerel dal `conflict/`'ta 30 gun saklanir;
 * `local` -> yuklenmis yerel dal baslangic olur, eski `current` `conflict/`'a tasinir (hicbir dal silinmez).
 * Vektorler eleman bazinda birlesir. Yuk bicimi `@minik/schema` sync-wire ile ortaktir.
 */
export async function syncResolve(env: Env, caller: Caller, raw: unknown): Promise<Res<SyncResolveResponse>> {
  const { db, blobs, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = SyncResolveRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const pid = me.value.id;
  if (!(await hasConsent(env.deps, caller.uid, pid, "cloudSave"))) return fail("consent_required");
  return idempotent(env.deps, caller.uid, input.requestId, async () => {
    const cpath = storagePaths.conflict(pid, input.deviceId, input.seq);
    const meta = await db.get<SaveMetaDoc>(paths.saveMeta(pid));
    const dev = await db.get<DeviceDoc>(paths.device(pid, input.deviceId));
    if (!meta || !dev || dev.syncState !== "conflict") return fail("no_conflict");
    if (input.choice === "server") {
      await db.update(paths.device(pid, input.deviceId), { syncState: "ok", lastAckSeq: input.seq });
      return ok({ seq: meta.seq });
    }
    const bytes = await blobs.get(cpath);
    if (!bytes) return fail("conflict_expired");
    const own = metaOfStoredSave(env, bytes, input.deviceId, clock.nowMs());
    if (!own) return fail("conflict_invalid");
    const old = await blobs.get(storagePaths.current(pid));
    if (old) await blobs.put(storagePaths.conflict(pid, meta.deviceId, meta.seq), old, "application/x-minik-island");
    await blobs.put(storagePaths.current(pid), bytes, "application/x-minik-island");
    await blobs.delete(cpath);
    const next: SaveMetaDoc = { ...own, seq: input.seq, vv: mergeVv(meta.vv, own.vv), storagePath: storagePaths.current(pid), updatedAt: clock.nowMs(), history: meta.history };
    await db.set(paths.saveMeta(pid), next);
    await db.update(paths.device(pid, input.deviceId), { syncState: "ok", lastAckSeq: input.seq });
    return ok({ seq: input.seq });
  });
}

const HISTORY_ID = /^history\/(\d+)$/;
const CONFLICT_ID = /^conflict\/([0-9a-f-]{36})-(\d+)$/;

/** Yedekler = `history/` (son 3) + `conflict/` (secilmeyen dallar, 30 gun); her birinin ust verisi dosyadan uretilir (docs/40 s3.3 `CloudBackup`). */
export async function backupList(env: Env, caller: Caller): Promise<Res<BackupListResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const { blobs, db, clock } = env.deps;
  const pid = me.value.id;
  const meta = await db.get<SaveMetaDoc>(paths.saveMeta(pid));
  const items: BackupListResponse["items"] = [];
  const add = async (id: string, path: string, deviceId: string): Promise<void> => {
    const bytes = await blobs.get(path);
    const m = bytes ? metaOfStoredSave(env, bytes, deviceId, clock.nowMs()) : null;
    if (m) items.push({ id, meta: m });
  };
  for (const h of meta?.history ?? []) await add(`history/${h.seq}`, h.storagePath, h.deviceId);
  for (const f of await blobs.list(`saves/${pid}/conflict/`)) {
    const m = /\/conflict\/([0-9a-f-]{36})-(\d+)\.minik$/.exec(f.path);
    if (m) await add(`conflict/${m[1]}-${m[2]}`, f.path, m[1]!);
  }
  return ok({ items });
}

/**
 * Yedek geri yukleme: sunucu dosyalari DEGISTIRMEZ, yalniz indirme yolunu verir. Istemci dosyayi indirir, ayni
 * dogrulayicidan gecirir, yerel yedek alir ve yeni baslangic olarak iter; boylece `vv` tekdurze artar (docs/40 s6 degismezler).
 */
export async function backupRestore(env: Env, caller: Caller, raw: unknown): Promise<Res<BackupRestoreResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = BackupRestoreRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const { db, blobs } = env.deps;
  const pid = me.value.id;
  let path: string | undefined;
  const h = HISTORY_ID.exec(parsed.data.id);
  const c = CONFLICT_ID.exec(parsed.data.id);
  if (h) path = (await db.get<SaveMetaDoc>(paths.saveMeta(pid)))?.history.find((e) => e.seq === Number(h[1]))?.storagePath;
  else if (c) path = storagePaths.conflict(pid, c[1]!, Number(c[2]));
  if (!path || !(await blobs.get(path))) return fail("not_found");
  return ok({ path });
}

export async function friendBlock(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const parsed = FriendBlockRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  return friendRemove(env, caller, { friendId: parsed.data.friendId, block: true });
}

export async function visitRecord(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const { db, clock, ids } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  const parsed = VisitRecordRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const id = ids.random(10);
  await db.set(`visits/${id}`, { visitorId: me.value.id, hostId: input.hostId, snapshotVer: input.snapshotVer, at: clock.nowMs() } satisfies VisitDoc);
  const r = await onVisitCreated(env, id);
  return r === "kept" ? ok(undefined) : fail("not_friend");
}

/** `sticker`: `STICKER_IDS` sirasi (istemci sozlesmesi). Tepki hem `reactions` hem sahibin `inbox` kutusuna yazilir. */
export async function stickerLeave(env: Env, caller: Caller, raw: unknown): Promise<Res<StickerLeaveResponse>> {
  const { db, clock, ids } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = StickerLeaveRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const stickerId = STICKER_IDS[input.sticker];
  if (stickerId === undefined) return fail("bad_sticker");
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  const id = ids.random(10);
  const doc: ReactionDoc = { fromPlayerId: me.value.id, toPlayerId: input.hostId, stickerId, cell: input.cell, ...(input.targetUid !== undefined ? { targetUid: input.targetUid } : {}), state: "new", createdAt: clock.nowMs(), viaCallable: true };
  await db.set(`reactions/${id}`, doc);
  if ((await onReactionCreated(env, id, { fromCallable: true })) !== "kept") return fail("rejected");
  await db.set(`players/${input.hostId}/inbox/${id}`, { reactionId: id, fromPlayerId: me.value.id, sticker: input.sticker, cell: input.cell, state: "new", at: clock.nowMs() });
  return ok({ id });
}

export async function stickerDismiss(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const { db } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = StickerDismissRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const r = await db.get<ReactionDoc>(`reactions/${input.reactionId}`);
  if (!r || r.toPlayerId !== me.value.id) return fail("not_found");
  await db.delete(`reactions/${input.reactionId}`);
  await db.delete(`players/${me.value.id}/inbox/${input.reactionId}`);
  return ok(undefined);
}

/** Kurallardaki gorunurluk kuraliyla ayni: cocuk `public` yok, onay gerekir. */
export async function visibilitySet(env: Env, caller: Caller, input: { visibility: string }): Promise<Res<{ visibility: Visibility }>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const v = input.visibility as Visibility;
  if (!(VISIBILITIES as readonly string[]).includes(v)) return fail("bad_visibility");
  if (v !== "private" && !(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  const p: PlayerDoc = me.value;
  if (v === "public" && !(p.ageBand === "adult" && p.flags["adultVerified"] === true)) return fail("public_not_allowed");
  await env.deps.db.update(paths.player(me.value.id), { visibility: v });
  return ok({ visibility: v });
}

/** Sunucu ad suzgeci (core ile ayni kod + genisletilmis liste). Kimlik gerekmez, App Check gerekir. */
export function moderationCheck(env: Env, caller: Caller, input: { text: string }): Res<{ allowed: boolean; code: string | null }> {
  if (!caller.appCheck) return fail("app_check_required");
  if (typeof input.text !== "string" || input.text.length > 200) return fail("bad_request");
  const v = checkNameServer(input.text, env.content, env.extraLists);
  return ok({ allowed: v.ok, code: v.ok ? null : v.code });
}

export async function report(env: Env, caller: Caller, raw: unknown): Promise<Res<ReportResponse>> {
  const { db, clock, ids } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ReportRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const id = ids.random(10);
  const doc: ReportDoc = { reporterPid: me.value.id, targetType: input.targetType, targetId: input.targetId, category: input.category, ...(input.note !== undefined ? { note: input.note } : {}), createdAt: clock.nowMs() };
  await db.set(`reports/${id}`, doc);
  await onReportCreated(env, id);
  const kept = await db.get(`reports/${id}`);
  return kept ? ok({ id }) : fail("bad_request");
}

const EVENT_NAME = /^[a-z0-9_.]{1,48}$/;

/** Analitik yukleme (varsayilan kapali; docs/43 s3.9): yalniz sayi/kisa kimlik alanli olaylar, 200 olay, 64 KB. */
export async function analyticsIngest(env: Env, caller: Caller, input: { events: unknown }): Promise<Res<{ accepted: number }>> {
  const { blobs, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  if (!Array.isArray(input.events) || input.events.length > 200) return fail("bad_request");
  const rl = await rateLimit(env.deps, "analytics", me.value.id);
  if (!rl.ok) return rl;
  const clean: unknown[] = [];
  for (const e of input.events) {
    if (e === null || typeof e !== "object") continue;
    const o = e as { name?: unknown; props?: unknown };
    if (typeof o.name !== "string" || !EVENT_NAME.test(o.name)) continue;
    const props: Record<string, number | boolean | string> = {};
    for (const [k, v] of Object.entries((o.props ?? {}) as Record<string, unknown>)) {
      if (!EVENT_NAME.test(k)) continue;
      if (typeof v === "number" && Number.isFinite(v)) props[k] = v;
      else if (typeof v === "boolean") props[k] = v;
      else if (typeof v === "string" && /^[a-z0-9_.]{1,32}$/.test(v)) props[k] = v; // serbest metin yok
    }
    clean.push({ name: o.name, props });
  }
  const body = new TextEncoder().encode(JSON.stringify(clean));
  if (body.length > 64 * 1024) return fail("too_large");
  // Oyuncu kimligi dosya adinda degil: yalnizca anonim kova.
  if (clean.length > 0) await blobs.put(`analytics/${clock.nowMs()}-${toHex(sha256(body)).slice(0, 12)}.json`, body, "application/json");
  return ok({ accepted: clean.length });
}
